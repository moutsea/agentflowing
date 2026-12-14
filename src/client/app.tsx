import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AgentLauncherPage } from "./pages/agent-launcher-page";
import { AuthPage, ForgotPasswordPage, ResetPasswordPage } from "./pages/auth-page";
import { LandingPage } from "./pages/landing-page";
import { MediaStudioPage } from "./pages/media-studio-page";
import { PricingPage } from "./pages/pricing-page";

const AgentPage = lazy(async () => ({
  default: (await import("./pages/agent-page")).AgentPage,
}));

export function App() {
  return (
    <Suspense
      fallback={
        <div
          className="route-state fullscreen"
          style={{ background: "linear-gradient(180deg, #eff8ff 0%, #f5f3ff 100%)", color: "#1e293b" }}
        >
          <span className="route-loader" />
          <strong>Загружаем помощника…</strong>
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/sign-in" element={<AuthPage mode="sign-in" />} />
        <Route path="/sign-up" element={<AuthPage mode="sign-up" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/app" element={<LandingPage />} />
        <Route path="/app/new" element={<AgentLauncherPage />} />
        <Route path="/app/chats/:chatId" element={<AgentPage />} />
        <Route path="/app/photo" element={<MediaStudioPage mode="photo" />} />
        <Route path="/app/voice" element={<MediaStudioPage mode="voice" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
