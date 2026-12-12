import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { routeAgentRequest } from "agents";
import { and, DrizzleQueryError, eq } from "drizzle-orm";

import { MonetizedAgent } from "./agents/monetized-agent";
import { createAuth, getAuthCapabilities } from "./auth";
import { createDatabase } from "./db";
import { agent, chat } from "./db/schema";
import { observeRequest } from "./middleware/observability";
import {
  anonymousRateLimitKey,
  enforceRateLimit,
  RateLimitExceededError,
} from "./middleware/rate-limit";
import { agentRoutes } from "./modules/agents/routes";
import { adminAnalyticsRoutes, analyticsRoutes } from "./modules/analytics/routes";
import { purgeExpiredAnalytics } from "./modules/analytics/service";
import { apiKeyRoutes } from "./modules/api-keys/routes";
import { billingRoutes } from "./modules/billing/routes";
import { couponRoutes } from "./modules/coupons/routes";
import { expireStaleDirectQrOrders } from "./modules/billing/direct-qr-service";
import { reapStaleAgentRuns } from "./modules/billing/service";
import { redemptionCodeRoutes } from "./modules/redemption-codes/routes";
import { chatRoutes } from "./modules/chats/routes";
import { fileRoutes } from "./modules/files/routes";
import { externalApiRoutes } from "./modules/external-api/routes";
import { externalCodesRoutes } from "./modules/external-codes/routes";
import { adminCodeRoutes } from "./modules/admin-codes/routes";
import { resolveWorkspace } from "./modules/workspaces/service";
import { adminNoticeRoutes, noticeRoutes } from "./modules/notices/routes";
import { workspaceRoutes } from "./modules/workspaces/routes";
import type { AppContext } from "./types";
import { codeLogId, logEvent, requestLogPath } from "./observability";

export { MonetizedAgent };

export const app = new Hono<AppContext>();
app.use("*", observeRequest);
app.use("*", secureHeaders());
app.use("*", async (context, next) => {
  await next();
  context.header("Permissions-Policy", "microphone=(self), camera=(self)");
});

app.use("/api/auth/*", async (context, next) => {
  if (context.req.method === "POST") {
    await enforceRateLimit({
      limiter: context.env.AUTH_RATE_LIMITER,
      key: anonymousRateLimitKey(context.req.raw),
      scope: "auth_write",
      requestId: context.var.requestId,
    });
  }
  await next();
});

app.get("/api/health", (context) =>
  context.json({
    ok: true,
    service: context.env.APP_NAME,
    timestamp: new Date().toISOString(),
  }),
);

app.get("/api/auth/capabilities", (context) => {
  context.header("cache-control", "public, max-age=60");
  return context.json(getAuthCapabilities(context.env));
});

app.on(["GET", "POST"], "/api/auth/*", (context) => {
  return createAuth(context.env).handler(context.req.raw);
});

app.route("/api/chats", chatRoutes);
app.route("/api/agents", agentRoutes);
app.route("/api/billing", billingRoutes);
app.route("/api/billing/redemption-codes", redemptionCodeRoutes);
app.route("/api/billing/coupons", couponRoutes);
// Page views never reach the Worker (assets serve the SPA), so the beacon is the
// only writer here. Both analytics routers must be registered before
// `/api` + workspaceRoutes, whose catch-all `requireAuth` would answer 401 first.
app.route("/api/analytics", analyticsRoutes);
app.post("/api/voice/transcribe", async (context) => {
  const auth = createAuth(context.env);
  const sessionResult = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!sessionResult) {
    return context.json({ error: { message: "Войдите в аккаунт для голосового ввода." } }, 401);
  }

  const formData = await context.req.formData().catch(() => null);
  const audioFile = formData?.get("audio");
  if (!audioFile || !(audioFile instanceof File)) {
    return context.json({ error: { message: "Аудиофайл не получен." } }, 400);
  }

  try {
    const buffer = await audioFile.arrayBuffer();
    const audioBytes = [...new Uint8Array(buffer)];
    const aiBinding = context.env.AI as unknown as {
      run: (model: string, input: Record<string, unknown>) => Promise<{ text?: string }>;
    };
    const result = await aiBinding.run("@cf/openai/whisper", {
      audio: audioBytes,
      language: "ru",
    });
    return context.json({ data: { text: (result?.text ?? "").trim() } });
  } catch (err) {
    return context.json(
      { error: { message: err instanceof Error ? err.message : "Ошибка распознавания речи." } },
      500,
    );
  }
});

app.post("/api/media/describe", async (context) => {
  const auth = createAuth(context.env);
  const sessionResult = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!sessionResult) {
    return context.json({ error: { message: "Войдите в аккаунт." } }, 401);
  }

  const formData = await context.req.formData().catch(() => null);
  const imageFile = formData?.get("image");
  if (!imageFile || !(imageFile instanceof File)) {
    return context.json({ error: { message: "Фото не получено." } }, 400);
  }

  try {
    const buffer = await imageFile.arrayBuffer();
    const imageBytes = [...new Uint8Array(buffer)];
    const aiBinding = context.env.AI as unknown as {
      run: (model: string, input: Record<string, unknown>) => Promise<{ description?: string; response?: string }>;
    };
    const res = await aiBinding.run("@cf/llava-hf/llava-1.5-7b-hf", {
      image: imageBytes,
      prompt: "Describe this photo in Russian in 2-3 warm, detailed sentences: who is in the photo, what they are doing, the setting and mood.",
      max_tokens: 220,
    });
    const description = (res?.description || res?.response || "").trim();
    return context.json({ data: { description } });
  } catch (err) {
    return context.json(
      { error: { message: err instanceof Error ? err.message : "Не удалось проанализировать фото." } },
      500,
    );
  }
});
app.route("/api/files", fileRoutes);
app.route("/api/api-keys", apiKeyRoutes);
app.route("/api/v1", externalApiRoutes);
app.route("/api/external", externalCodesRoutes);
app.route("/api/notices", noticeRoutes);
app.route("/api/admin/notices", adminNoticeRoutes);
app.route("/api/admin/analytics", adminAnalyticsRoutes);
app.route("/api/admin", adminCodeRoutes);
app.post("/api/media/generate", async (context) => {
  const auth = createAuth(context.env);
  const sessionResult = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!sessionResult) {
    return context.json({ error: { message: "Войдите в аккаунт, чтобы создавать изображения." } }, 401);
  }

  const body = await context.req
    .json<{ mode?: string; prompt?: string; sourceImage?: string | null }>()
    .catch(() => ({}));

    const mode = body.mode === "video" ? "video" : body.mode === "voice" ? "voice" : "photo";

  const userPrompt = (body.prompt ?? "").trim();
  if (!userPrompt && !body.sourceImage) {
    return context.json({ error: { message: "Введите описание или прикрепите исходное фото." } }, 400);
  }

  if (mode === "video") {
    return context.json({
      data: {
        message:
          "Генерация видео в реальном времени находится в стадии подключения. Пока вы можете создавать подробные сценарии и раскадровки в основном чате AI Мир!",
      },
    });
  }

  const workspace = await resolveWorkspace({
    env: context.env,
    userId: sessionResult.user.id,
    userName: sessionResult.user.name,
    activeOrganizationId: sessionResult.session.activeOrganizationId,
  });

    const cost = mode === "voice" ? 3 : 5;

  const balanceRow = await context.env.DB.prepare(
    `SELECT COALESCE(SUM(delta), 0) AS balance FROM credit_ledger WHERE organization_id = ?`,
  )
    .bind(workspace.organization.id)
    .first<{ balance: number }>();

  const currentBalance = Number(balanceRow?.balance ?? 0);
  if (currentBalance < cost) {
    return context.json(
      {
        error: {
          message: `Недостаточно кредитов (доступно: ${currentBalance}, требуется: ${cost}). Пополните баланс в разделе «Тарифы».`,
        },
      },
      402,
    );
  }

    if (mode === "voice") {
    try {
      const ttsBinding = context.env.AI as unknown as {
        run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
      };
       const audioRes = (await ttsBinding.run("@cf/deepgram/aura-1", {
        text: userPrompt,
      })) as { audio?: string } | ReadableStream | ArrayBuffer | Uint8Array;
   let audioUrl = "";

  if (audioRes && typeof audioRes === "object" && "audio" in audioRes && typeof audioRes.audio === "string") {
     audioUrl = `data:audio/wav;base64,${audioRes.audio}`;
  
      } else if (audioRes instanceof ReadableStream || audioRes instanceof Uint8Array || audioRes instanceof ArrayBuffer) {
        const buffer =
          audioRes instanceof ReadableStream
            ? await new Response(audioRes).arrayBuffer()
            : audioRes instanceof Uint8Array
              ? audioRes.buffer
              : audioRes;
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
         audioUrl = `data:audio/wav;base64,${btoa(binary)}`;

      }

      if (!audioUrl) {
        return context.json({ error: { message: "Не удалось озвучить текст. Попробуйте сократить фразу." } }, 502);
      }

      const ledgerId = `ledger_voice_${crypto.randomUUID()}`;
      await context.env.DB.prepare(
        `INSERT INTO credit_ledger
         (id, organization_id, delta, type, idempotency_key, description,
          reference_type, reference_id, created_at)
         VALUES (?, ?, ?, 'spend', ?, 'ИИ Озвучка', 'media', ?, unixepoch())`,
      )
        .bind(ledgerId, workspace.organization.id, -cost, ledgerId, ledgerId)
        .run();

      return context.json({
        data: {
          url: audioUrl,
          message: `Озвучка готова! Списано ${cost} кредита.`,
        },
      });
    } catch (err) {
      return context.json(
        {
          error: {
            message: err instanceof Error ? `Ошибка озвучки: ${err.message}` : "Не удалось озвучить текст.",
          },
        },
        500,
      );
    }
  }

const aiBinding = context.env.AI as unknown as {
    run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
  };

  let englishPrompt = userPrompt || "High quality artistic photo enhancement, vibrant lighting, 4k";
  if (userPrompt) {
    try {
      const translated = (await aiBinding.run("@cf/meta/llama-3.1-8b-instruct", {
        messages: [
          {
            role: "system",
            content:
              "Convert the user's Russian image request into a precise, vivid English prompt for Flux image generation. Describe the main subject, appearance, style, and mood clearly (for example, 'баба яга' = 'scary old Slavic folklore witch with crooked nose and wild gray hair in a dark mystical forest'). Focus strictly on what the user asked for. Return ONLY the English prompt.",

          },
          { role: "user", content: userPrompt },
        ],
      })) as { response?: string };
      if (translated?.response?.trim()) {
        englishPrompt = translated.response.trim();
      }
    } catch {
      // Fallback to original prompt if translation step fails
    }
  }

  try {
    const rawResult = await aiBinding.run("@cf/black-forest-labs/flux-1-schnell", {
      prompt: englishPrompt,
      steps: 4,
    });

    let dataUrl = "";
    if (rawResult && typeof rawResult === "object" && "image" in rawResult && typeof (rawResult as { image?: unknown }).image === "string") {
      dataUrl = `data:image/jpeg;base64,${(rawResult as { image: string }).image}`;
    } else if (rawResult instanceof ReadableStream || rawResult instanceof Uint8Array || rawResult instanceof ArrayBuffer) {
      const buffer =
        rawResult instanceof ReadableStream
          ? await new Response(rawResult).arrayBuffer()
          : rawResult instanceof Uint8Array
            ? rawResult.buffer
            : rawResult;
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i += 1) {
        binary += String.fromCharCode(bytes[i]);
      }
      dataUrl = `data:image/png;base64,${btoa(binary)}`;
    }

    if (!dataUrl) {
      return context.json({ error: { message: "Нейросеть не вернула изображение. Попробуйте изменить описание." } }, 502);
    }

    const ledgerId = `ledger_photo_${crypto.randomUUID()}`;
    await context.env.DB.prepare(
      `INSERT INTO credit_ledger
       (id, organization_id, delta, type, idempotency_key, description,
        reference_type, reference_id, created_at)
       VALUES (?, ?, ?, 'spend', ?, 'ИИ Фото и Картинки', 'media', ?, unixepoch())`,
    )
      .bind(ledgerId, workspace.organization.id, -cost, ledgerId, ledgerId)
      .run();

    return context.json({
      data: {
        url: dataUrl,
        message: `Готово! Списано ${cost} кредитов.`,
      },
    });
  } catch (err) {
    return context.json(
      {
        error: {
          message:
            err instanceof Error
              ? `Ошибка генерации: ${err.message}`
              : "Не удалось создать изображение. Попробуйте ещё раз.",
        },
      },
      500,
    );
  }
});

app.route("/api", workspaceRoutes);

app.all("/agents/*", async (context) => {
  const pathSegments = context.req.path.split("/").filter(Boolean);
  if (pathSegments[0] !== "agents" || pathSegments[1] !== "monetized-agent") {
    return context.json({ error: "not_found", message: "Agent not found" }, 404);
  }
  let instanceName = "";
  try {
    instanceName = decodeURIComponent(pathSegments[2] ?? "");
  } catch {
    return context.json({ error: "invalid_request", message: "Invalid Agent name" }, 400);
  }
  if (!instanceName) {
    return context.json({ error: "invalid_request", message: "Agent name is required" }, 400);
  }

  const auth = createAuth(context.env);
  const result = await auth.api.getSession({ headers: context.req.raw.headers });
  if (!result) {
    return context.json({ error: "unauthorized", message: "Sign in is required" }, 401);
  }
  const workspace = await resolveWorkspace({
    env: context.env,
    userId: result.user.id,
    userName: result.user.name,
    activeOrganizationId: result.session.activeOrganizationId,
  });
  const [ownedChat] = await createDatabase(context.env)
    .select({ id: chat.id, chatStatus: chat.status, agentStatus: agent.status })
    .from(chat)
    .innerJoin(agent, eq(agent.id, chat.agentId))
    .where(
      and(
        eq(chat.id, instanceName),
        eq(chat.organizationId, workspace.organization.id),
        eq(chat.userId, result.user.id),
      ),
    )
    .limit(1);
  if (!ownedChat) {
    return context.json({ error: "not_found", message: "Chat not found" }, 404);
  }
  if (ownedChat.chatStatus !== "active" || ownedChat.agentStatus !== "live") {
    return context.json({ error: "agent_unavailable", message: "Agent is not live" }, 409);
  }

  const response = await routeAgentRequest(context.req.raw, context.env);
  // Durable Object fetch responses have immutable headers. Preserve the body and
  // WebSocket upgrade while allowing the outer middleware to add security headers.
  return response
    ? new Response(response.body, response)
    : context.json({ error: "Agent not found" }, 404);
});

app.notFound((context) => context.json({ error: "Not found" }, 404));

app.onError(async (error, context) => {
  if (error instanceof HTTPException && error.status < 500) {
    return context.json({ error: "invalid_request", message: error.message }, error.status);
  }
  if (error instanceof RateLimitExceededError) {
    context.header("retry-after", String(error.retryAfterSeconds));
    return context.json({ error: "rate_limited", message: error.message, scope: error.scope }, 429);
  }
  const input = /^\/api\/billing\/(?:coupons|redemption-codes)(?:\/|$)/.test(context.req.path)
    ? await context.req.json<{ code?: unknown }>().catch(() => null)
    : null;
  logEvent("error", "request.failed", {
    requestId: context.var.requestId,
    method: context.req.method,
    path: requestLogPath(context.req.path),
    error: error instanceof DrizzleQueryError ? "database_error" : "internal_error",
    objectId: typeof input?.code === "string" ? await codeLogId(input.code) : undefined,
    retryable: true,
  });
  return context.json(
    {
      error: "internal_error",
      message: "A temporary server error occurred. Please retry.",
      messages: {
        en: "A temporary server error occurred. Please retry.",
        "zh-CN": "服务器暂时不可用，请稍后重试。",
      },
    },
    500,
  );
});

export default {
  fetch(request, env, executionContext) {
    return app.fetch(request, env, executionContext);
  },
  async scheduled(_controller, env) {
    await reapStaleAgentRuns({ env });
    // PaymentIntents do not expire on their own, so abandoned QR codes have to
    // be swept up here as well. A Stripe outage must not fail the whole run:
    // the agent reaper above has already done its work and this sweep is
    // retried on the next tick anyway.
    try {
      await expireStaleDirectQrOrders({ env });
    } catch (error) {
      logEvent("error", "billing.direct_qr_reaper_failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
    // Retention is measured in whole days, so running this every five minutes
    // deletes nothing on most ticks; the delete is idempotent, and tying it to
    // the daily boundary would need extra bookkeeping for no benefit.
    try {
      await purgeExpiredAnalytics({ env });
    } catch (error) {
      logEvent("error", "analytics.purge_failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  },
} satisfies ExportedHandler<Env>;
