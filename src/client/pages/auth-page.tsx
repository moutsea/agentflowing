import { ArrowRight, KeyRound, LoaderCircle, LockKeyhole, Mail, Send, Sparkles, UserRound } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { authClient } from "../auth-client";
import { LanguageSwitcher } from "../components/language-switcher";

type AuthMode = "sign-in" | "sign-up";

function safeRedirect(search: string) {
  const candidate = new URLSearchParams(search).get("redirect");
  return candidate?.startsWith("/") && !candidate.startsWith("//") ? candidate : "/app";
}

function authRoute(path: string, redirectTo: string) {
  return `${path}?redirect=${encodeURIComponent(redirectTo)}`;
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>   <style>{`
        .auth-page {
          min-height: 100dvh;
          background: linear-gradient(180deg, #f4f9fc 0%, #ffffff 55%, #e5f6f0 100%) !important;
          color: #111827 !important;
        }
         .auth-story {
          background: linear-gradient(180deg, #b8ecfa 0%, #e7ddf7 100%) !important;
          color: #111827 !important;
          border-bottom: 1px solid rgba(17, 24, 39, 0.06) !important;
          padding: 20px 20px 24px !important;
          min-height: auto !important;
        }

        .auth-story h1,
        .auth-story p,
        .auth-story .mir-brand-name {
          color: #111827 !important;
        }
        .auth-story .eyebrow,
        .auth-form-card .eyebrow {
          color: #2563eb !important;
        }
       .auth-story select,
        .auth-story button {
          color: #111827 !important;
          background: rgba(255, 255, 255, 0.78) !important;
          border: 1px solid rgba(17, 24, 39, 0.12) !important;
        }

         .auth-proof span {
          background: rgba(255, 255, 255, 0.8) !important;
          color: #1e293b !important;
          border: 1px solid #ffffff !important;
        }
          .auth-proof span {
          background: rgba(255, 255, 255, 0.8) !important;
          color: #1e293b !important;
          border: 1px solid #ffffff !important;
        }
        .auth-form-panel {
          background: transparent !important;
          padding: 16px 16px 28px !important;
          align-items: flex-start !important;
        }


        .auth-form-card {
          background: rgba(255, 255, 255, 0.95) !important;
          border: 1px solid rgba(226, 232, 240, 0.9) !important;
          box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06) !important;
          color: #111827 !important;
        }
        .auth-lock {
          background: #e0f2fe !important;
          color: #2563eb !important;
        }
        .auth-form-card .button {
          background: #1d4ed8 !important;
          color: #ffffff !important;
          border: none !important;
        }
        .auth-switch a,
        .auth-label-row a {
          color: #2563eb !important;
        }
      `}</style>

    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-brand-row">
          <Link to="/" className="mir-brand">
            <span className="mir-logo-icon"><Sparkles size={20} fill="currentColor" /></span>
            <span className="mir-brand-name">AI Мир</span>
          </Link>
          <LanguageSwitcher />
        </div>
       <div className="auth-story-copy">
          <span className="eyebrow">КНИГА СЕМЬИ</span>
          <h1>Сохраните тёплые истории вашей семьи</h1>
          <p>
            Умный собеседник бережно запишет ваши воспоминания голосом или
            текстом и соберёт их в настоящую книгу.
          </p>
        </div>
        <div className="auth-proof">
          <span>Живая беседа голосом</span>
          <span>Бесплатный старт</span>
          <span>Приватность историй</span>
        </div>
      </section>
      <section className="auth-form-panel">{children}</section>
    </main>
      </>
  );
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isSignUp = mode === "sign-up";
  const redirectTo = safeRedirect(location.search);

  if (!isPending && session?.user) return <Navigate to={redirectTo} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.message || "Неверный email или пароль");
        return;
      }
      navigate(redirectTo, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ошибка авторизации");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <span className="auth-lock"><LockKeyhole size={18} /></span>
        <span className="eyebrow">{isSignUp ? "СОЗДАНИЕ АККАУНТА" : "С ВОЗВРАЩЕНИЕМ"}</span>
        <h2>{isSignUp ? "Начните бесплатно" : "Вход в AI Мир"}</h2>
        <p>{isSignUp ? "Личное рабочее пространство и бонусы создадутся автоматически." : "Войдите, чтобы продолжить работу."}</p>
        <form className="auth-form" onSubmit={submit}>
          {isSignUp && (
            <label>
              <span>Ваше имя</span>
              <div>
                <UserRound size={16} />
                <input autoComplete="name" onChange={(e) => setName(e.target.value)} placeholder="Например, Анна" required type="text" value={name} />
              </div>
            </label>
          )}
          <label>
            <span>Электронная почта (Email)</span>
            <div>
              <Mail size={16} />
              <input autoComplete="email" onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required type="email" value={email} />
            </div>
          </label>
          <label>
            <span className="auth-label-row">
              <span>Пароль</span>
              {!isSignUp && <Link to={authRoute("/forgot-password", redirectTo)}>Забыли пароль?</Link>}
            </span>
            <div>
              <LockKeyhole size={16} />
              <input autoComplete={isSignUp ? "new-password" : "current-password"} minLength={8} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 8 символов" required type="password" value={password} />
            </div>
          </label>
          {error && <div className="auth-error">{error}</div>}
          <button className="button button-dark auth-submit" disabled={submitting} type="submit">
            {submitting ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}
            {isSignUp ? "Создать аккаунт бесплатно" : "Войти"}
          </button>
        </form>
        <small className="auth-switch">
          {isSignUp ? "Уже есть аккаунт?" : "Впервые в AI Мир?"}{" "}
          <Link to={authRoute(isSignUp ? "/sign-in" : "/sign-up", redirectTo)}>{isSignUp ? "Войти" : "Создать аккаунт"}</Link>
        </small>
      </div>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const redirectTo = safeRedirect(location.search);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: "/reset-password" });
      if (result.error) { setError(result.error.message || "Не удалось отправить письмо"); return; }
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось отправить письмо");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <span className="auth-lock"><Mail size={18} /></span>
        <span className="eyebrow">ВОССТАНОВЛЕНИЕ ДОСТУПА</span>
        <h2>Сброс пароля</h2>
        <p>Введите ваш email, и мы отправим ссылку для сброса пароля.</p>
        {sent ? (
          <div className="auth-success auth-notice">Инструкция отправлена на вашу почту.</div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <label>
              <span>Электронная почта (Email)</span>
              <div>
                <Mail size={16} />
                <input autoComplete="email" onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required type="email" value={email} />
              </div>
            </label>
            {error && <div className="auth-error">{error}</div>}
            <button className="button button-dark auth-submit" disabled={submitting} type="submit">
              {submitting ? <LoaderCircle className="spin" size={17} /> : <Send size={17} />} Отправить ссылку
            </button>
          </form>
        )}
        <small className="auth-switch"><Link to={authRoute("/sign-in", redirectTo)}>Вернуться ко входу</Link></small>
      </div>
    </AuthLayout>
  );
}
export function ResetPasswordPage() {
  const location = useLocation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const parameters = new URLSearchParams(location.search);
  const token = parameters.get("token");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) { setError("Пароли не совпадают"); return; }
    if (!token) return;
    setSubmitting(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) { setError(result.error.message || "Не удалось обновить пароль"); return; }
      setComplete(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось обновить пароль");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <span className="auth-lock"><KeyRound size={18} /></span>
        <span className="eyebrow">ВОССТАНОВЛЕНИЕ ДОСТУПА</span>
        <h2>Новый пароль</h2>
        <p>Придумайте новый пароль (минимум 8 символов).</p>
        {!token ? (
          <div className="auth-error auth-notice">Ссылка недействительна или устарела.</div>
        ) : complete ? (
          <div className="auth-success auth-notice">Пароль успешно изменён!</div>
        ) : (
          <form className="auth-form" onSubmit={submit}>
            <label>
              <span>Новый пароль</span>
              <div>
                <LockKeyhole size={16} />
                <input autoComplete="new-password" minLength={8} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 8 символов" required type="password" value={password} />
              </div>
            </label>
            <label>
              <span>Повторите пароль</span>
              <div>
                <LockKeyhole size={16} />
                <input autoComplete="new-password" minLength={8} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Повторите пароль" required type="password" value={confirmPassword} />
              </div>
            </label>
            {error && <div className="auth-error">{error}</div>}
            <button className="button button-dark auth-submit" disabled={submitting} type="submit">
              {submitting ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />} Сохранить пароль
            </button>
          </form>
        )}
        <small className="auth-switch"><Link to="/sign-in">Перейти ко входу</Link></small>
      </div>
    </AuthLayout>
  );
}
