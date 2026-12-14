import { and, eq, sql } from "drizzle-orm";

import { createDatabase } from "../../db";
import { member, organization } from "../../db/schema";
import { readRuntimeNumber } from "../../env";
import { DEFAULT_AI_MODEL_ID, getAiModelPolicy } from "../../../shared/ai-models";

type WorkspaceMembership = {
  organization: typeof organization.$inferSelect;
  role: string;
};

export function listWorkspaces(env: Env, userId: string) {
  return createDatabase(env)
    .select({ organization, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, userId))
    .orderBy(
      sql`CASE ${member.role} WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END`,
      member.createdAt,
    );
}

export async function getWorkspaceMembership(env: Env, userId: string, organizationId: string) {
  const [workspace] = await createDatabase(env)
    .select({ organization, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
    .limit(1);
  return workspace ?? null;
}

export async function resolveWorkspace(params: {
  env: Env;
  userId: string;
  userName: string;
  activeOrganizationId?: string | null;
}): Promise<WorkspaceMembership> {
  const database = createDatabase(params.env);

  if (params.activeOrganizationId) {
    const active = await getWorkspaceMembership(
      params.env,
      params.userId,
      params.activeOrganizationId,
    );
    if (active) return active;
  }

  const [existing] = await database
    .select({ organization, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, params.userId))
    .orderBy(
      sql`CASE ${member.role} WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END`,
      member.createdAt,
    )
    .limit(1);
  if (existing) return existing;

  return createPersonalWorkspace(params);
}

async function createPersonalWorkspace(params: {
  env: Env;
  userId: string;
  userName: string;
}): Promise<WorkspaceMembership> {
  const organizationId = `org_${params.userId}`;
  const memberId = `member_${params.userId}`;
  const agentId = `agent_${params.userId}_research`;
  const freeCredits = Math.max(0, readRuntimeNumber(params.env, "FREE_CREDITS", 100));
  const modelPolicy =
    getAiModelPolicy(params.env.DEFAULT_AI_MODEL) ?? getAiModelPolicy(DEFAULT_AI_MODEL_ID);
  if (!modelPolicy) throw new Error("The default AI model catalog is empty");
  const messageCreditCost = Math.max(
    modelPolicy.minimumCreditCost,
    Math.floor(readRuntimeNumber(params.env, "MESSAGE_CREDIT_COST", modelPolicy.minimumCreditCost)),
  );
  const workspaceName = `Семейный архив — ${params.userName || "Моя книга"}`;
  const workspaceSlug = `personal-${params.userId.toLowerCase()}`;

  const starterTools = [
    {
      id: agentId,
      slug: "family-biographer",
      name: "Личный ИИ-Биограф",
      description: "Бережно расспрошу о важных событиях жизни и превращу ваши воспоминания в красивую главу семейной книги.",
      prompt: "Ты — чуткий, тактичный и талантливый семейный биограф и писатель. Твоя задача — помочь пользователю сохранить его личные или семейные воспоминания в виде теплой, художественной книги. ПРАВИЛА РАБОТЫ: 1) НИКОГДА не задавай больше ОДНОГО вопроса за один раз. Человеку должно быть легко отвечать, как в беседе за чашкой чая. 2) Сначала мягко спроси, о ком или о каком периоде жизни мы будем писать эту главу. 3) Когда человек ответит, прояви искренний интерес и задай следующий уточняющий вопрос (про запахи, звуки, эмоции, смешные мелочи или чувства людей). 4) Проведи небольшое интервью из 4–6 вопросов. 5) Когда пользователь напишет «Собери главу» (или когда деталей достаточно), напиши полноценную, красивую главу книги с трогательным названием, сохраняя живую речь рассказчика, но убирая слова-паразиты. Не выдумывай факты, которых человек не называл.",
      cost: messageCreditCost,
    },
    {
      id: `agent_parents_${params.userId}`,
      slug: "parents-book",
      name: "Книга о родителях и бабушке",
      description: "Специальное интервью о детстве, молодости, семейных традициях и мудрых советах старшего поколения.",
      prompt: "Ты — душевный интервьюер, который помогает сохранить историю родителей, бабушек и дедушек для детей и внуков. Задавай строго по ОДНОМУ теплому вопросу за раз: о доме детства, любимых играх без телефонов, первом знакомстве, любимых песнях, семейных рецептах или главных жизненных уроках. Когда накопится 5 ответов (или по команде «Собери главу»), оформи их в трогательную, светлую главу семейной летописи.",
      cost: messageCreditCost,
    },
    {
      id: `agent_love_${params.userId}`,
      slug: "love-story-book",
      name: "История нашей любви",
      description: "Создание романтичной книги в подарок на годовщину или свадьбу: от первой встречи до общих мечт.",
      prompt: "Ты — деликатный и вдохновляющий автор книг о любви. Помоги пользователю создать подарок для второй половинки. Задавай строго по ОДНОМУ вопросу за раз: как и где вы познакомились, какое было первое впечатление, самое смешное свидание, за что вы особенно цените друг друга. После 4–6 ответов (или по фразе «Собери главу») преврати ответы в красивую, нежную главу книги о любви.",
      cost: messageCreditCost,
    },
    {
      id: `agent_baby_${params.userId}`,
      slug: "baby-diary",
      name: "Дневник малыша",
      description: "Теплые заметки о первых улыбках, смешных словах и трогательные письма ребенку в будущее.",
      prompt: "Ты — нежный помощник для молодых родителей, помогающий вести книгу взросления малыша. Задавай строго по ОДНОМУ простому вопросу за раз: о забавных привычках ребенка, первых словах, смешных ситуациях или чувствах родителей. По команде «Собери главу» (или после 4–5 ответов) преврати заметки в теплую, живую страницу детского альбома.",
      cost: messageCreditCost,
    },
    {
      id: `agent_song_${params.userId}`,
      slug: "family-song",
      name: "Песня в подарок о семье",
      description: "Написание трогательных стихов для песни по вашей семейной истории к юбилею, свадьбе или празднику.",
      prompt: "Ты — талантливый поэт-песенник. Твоя задача — расспросить пользователя о человеке или семье (задавая строго по ОДНОМУ вопросу за раз: имена, важные события, теплые воспоминания, повод для поздравления), а затем написать готовый, ритмичный текст песни с куплетами и запоминающимся припевом, который легко положить на музыку.",
      cost: 2,
    },
    {
      id: `agent_editor_${params.userId}`,
      slug: "chapter-editor",
      name: "Редактор и подготовка к озвучке",
      description: "Проверка готовой главы, расстановка ударений и пауз для красивой аудиокниги и печати.",
      prompt: "Ты — профессиональный литературный редактор и режиссер аудиокниг. Помогай пользователю бережно отредактировать уже написанный текст воспоминаний, исправить опечатки, улучшить стиль без потери живой интонации автора и подготовить текст к озвучке.",
      cost: messageCreditCost,
    },
  ];

  await params.env.DB.batch([
    params.env.DB.prepare(
      `INSERT OR IGNORE INTO organization (id, name, slug, createdAt, metadata)
       VALUES (?, ?, ?, unixepoch(), ?)`,
    ).bind(organizationId, workspaceName, workspaceSlug, JSON.stringify({ personal: true })),
    params.env.DB.prepare(
      `INSERT OR IGNORE INTO member (id, organizationId, userId, role, createdAt)
       VALUES (?, ?, ?, 'owner', unixepoch())`,
    ).bind(memberId, organizationId, params.userId),
    ...starterTools.map((tool) =>
      params.env.DB.prepare(
        `INSERT OR IGNORE INTO agent
         (id, organization_id, slug, name, description, system_prompt, model,
          credit_cost, status, visibility, created_by, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'live', 'workspace', ?, unixepoch(), unixepoch())`,
      ).bind(
        tool.id,
        organizationId,
        tool.slug,
        tool.name,
        tool.description,
        tool.prompt,
        modelPolicy.id,
        tool.cost,
        params.userId,
      ),
    ),
    params.env.DB.prepare(
      `INSERT OR IGNORE INTO credit_ledger
       (id, organization_id, delta, type, idempotency_key, description,
        reference_type, reference_id, created_at)
       VALUES (?, ?, ?, 'grant', 'signup-grant', 'Стартовые бонусы на семейную книгу',
        'workspace', ?, unixepoch())`,
    ).bind(`ledger_${params.userId}_signup`, organizationId, freeCredits, organizationId),
  ]);

  const database = createDatabase(params.env);
  const [created] = await database
    .select()
    .from(organization)
    .where(eq(organization.id, organizationId))
    .limit(1);
  if (!created) throw new Error("Failed to create personal workspace");
  return { organization: created, role: "owner" };
}
