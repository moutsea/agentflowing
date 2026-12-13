import {
  ArrowUp,
  AudioLines,
  BookOpen,
  Camera,
  ImagePlus,
  LogIn,
  Menu,
  Mic,
  Plus,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { authClient } from "../auth-client";

const quickStarters = [
  "Вспомним тёплую историю из детства",
  "Запишем рассказ о родителях или бабушке",
  "Помоги собрать книгу воспоминаний в подарок",
];

export function LandingPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<{ name?: string; email?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void authClient
      .getSession()
      .then((res: any) => {
        if (!active) return;
        const currentUser = res?.data?.user ?? null;
        setUser(currentUser);
        setLoading(false);
       })

      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const goToChat = (text: string, autoVoice = false) => {
    const clean = text.trim();
    const params = new URLSearchParams();
    if (clean) params.set("q", clean);
    if (autoVoice) params.set("voice", "1");
    const target = params.toString() ? `/app/new?${params.toString()}` : "/app/new";
    if (user) {
      navigate(target);
    } else {
      navigate(`/sign-in?redirect=${encodeURIComponent(target)}`);
    }

  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    goToChat(query);
  };

      if (loading) {
      return (
      <div
        className="route-state fullscreen"
        style={{ background: "linear-gradient(180deg, #eff8ff 0%, #f5f3ff 100%)", color: "#1e293b" }}
      >
        <span className="route-loader" />
        <strong>Открываем помощника…</strong>
      </div>
    );
  }

  return (
        <div
      style={{
        minHeight: "100dvh",
        background: "linear-gradient(180deg, #9EE6F5 0%, #E7DBF5 52%, #F7FAFC 100%)",
        color: "#111827",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        overflowX: "hidden",
      }}
    >
      {menuOpen && (
        <div
          onClick={() => setMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.35)",
            backdropFilter: "blur(3px)",
            zIndex: 50,
            display: "flex",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "84%",
              maxWidth: "330px",
              height: "100%",
              background: "#ffffff",
              padding: "20px 18px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "8px 0 30px rgba(15, 23, 42, 0.12)",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "22px",
                }}
              >
                <span style={{ fontSize: "17px", fontWeight: 700, color: "#1e293b" }}>
                  Личный кабинет
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    border: "none",
                    background: "#f1f5f9",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div
                style={{
                  background: "linear-gradient(135deg, #eff6ff 0%, #f5f3ff 100%)",
                  borderRadius: "18px",
                  padding: "16px",
                  marginBottom: "18px",
                }}
              >
                <p style={{ margin: "0 0 12px", fontSize: "14px", color: "#334155", lineHeight: 1.5 }}>
                  Войдите, чтобы ваши истории, диалоги и готовые книги сохранялись в личном кабинете.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <Link
                    to="/sign-in"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      background: "#172554",
                      color: "#ffffff",
                      padding: "11px 14px",
                      borderRadius: "12px",
                      textDecoration: "none",
                      fontSize: "14px",
                      fontWeight: 600,
                    }}
                  >
                    <LogIn size={16} /> Войти в кабинет
                  </Link>
                  <Link
                    to="/sign-up"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      background: "#ffffff",
                      color: "#1e293b",
                      border: "1px solid #cbd5e1",
                      padding: "10px 14px",
                      borderRadius: "12px",
                      textDecoration: "none",
                      fontSize: "14px",
                      fontWeight: 600,
                    }}
                  >
                    <UserPlus size={16} /> Создать аккаунт
                  </Link>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setAboutOpen(true);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "12px",
                    border: "none",
                    background: "transparent",
                    color: "#1e293b",
                    fontSize: "15px",
                    fontWeight: 500,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <BookOpen size={18} color="#3b82f6" /> Что умеет помощник
                </button>
                <Link
                  to="/pricing"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "12px",
                    color: "#1e293b",
                    textDecoration: "none",
                    fontSize: "15px",
                    fontWeight: 500,
                  }}
                >
                  <Sparkles size={18} color="#8b5cf6" /> Тарифы и возможности
                </Link>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: "12px", color: "#94a3b8" }}>
              Бережная приватность ваших историй
            </p>
          </aside>
        </div>
      )}

      {aboutOpen && (
        <div
          onClick={() => setAboutOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.4)",
            backdropFilter: "blur(3px)",
            zIndex: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "24px",
              padding: "22px",
              maxWidth: "420px",
              width: "100%",
              boxShadow: "0 20px 40px rgba(15, 23, 42, 0.16)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <strong style={{ fontSize: "18px" }}>Что умеет помощник</strong>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                style={{ width: "32px", height: "32px", borderRadius: "50%", border: "none", background: "#f1f5f9", cursor: "pointer" }}
              >
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", color: "#475569", lineHeight: 1.55 }}>
              Рассказывайте истории голосом или текстом — помощник мягко задаст уточняющие вопросы, отредактирует главы и соберёт семейную книгу воспоминаний.
            </p>
          </div>
        </div>
      )}
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px" }}>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          title="Меню и личный кабинет"
          style={{ width: "42px", height: "42px", borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.85)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
        >
          <Menu size={20} />
        </button>

        <button
          type="button"
          onClick={() => goToChat("")}
          title="Новый диалог"
          style={{ width: "42px", height: "42px", borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.85)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
        >
          <Plus size={20} />
        </button>
      </header>
        <main style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "0 16px 12px", maxWidth: "560px", width: "100%", margin: "0 auto", gap: "10px" }}>
          <div style={{ textAlign: "center" }}>
            <style>{`

        @keyframes botLook {
              0%, 100% { transform: translate(0px, 0px); }
              22% { transform: translate(-5px, -1.5px); }
              48% { transform: translate(5px, 1.5px); }
              74% { transform: translate(0px, -2.5px); }
            }
            @keyframes botBlink {
              0%, 92%, 100% { transform: scaleY(1); }
              96% { transform: scaleY(0.06); }
            }
          `}</style>

          <div
            onClick={() => goToChat("", true)}
            title="Нажмите, чтобы поговорить голосом"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "10px",
              cursor: "pointer",
            }}
          >
            <svg width="124" height="68" viewBox="0 0 124 68" fill="none">
              <defs>
                <filter id="pureEyeGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <g style={{ transformOrigin: "34px 28px", animation: "botBlink 4.6s infinite ease-in-out" }}>
                <circle cx="34" cy="28" r="18" fill="#ffffff" stroke="#3b82f6" strokeWidth="4" filter="url(#pureEyeGlow)" />
                <g style={{ animation: "botLook 6.5s infinite ease-in-out" }}>
                  <circle cx="34" cy="28" r="8.5" fill="#1d4ed8" />
                  <circle cx="30.5" cy="24.5" r="3" fill="#ffffff" />
                </g>
              </g>

              <path
                d="M 52 50 Q 62 60 72 50"
                stroke="#3b82f6"
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
                filter="url(#pureEyeGlow)"
              />

              <g style={{ transformOrigin: "90px 28px", animation: "botBlink 4.6s infinite ease-in-out" }}>
                <circle cx="90" cy="28" r="18" fill="#ffffff" stroke="#3b82f6" strokeWidth="4" filter="url(#pureEyeGlow)" />
                <g style={{ animation: "botLook 6.5s infinite ease-in-out" }}>
                  <circle cx="90" cy="28" r="8.5" fill="#1d4ed8" />
                  <circle cx="86.5" cy="24.5" r="3" fill="#ffffff" />
                </g>
              </g>
            </svg>
          </div>

          <h1 style={{ margin: "0 0 8px", fontSize: "24px", fontWeight: 700, color: "#1e293b" }}>
            Привет! Рад тебя видеть
          </h1>
          <p style={{ margin: 0, fontSize: "15px", color: "#475569" }}>
            Расскажи историю голосом или напиши — соберём её в книгу воспоминаний
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", margin: "20px 0" }}>
          {quickStarters.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => goToChat(item)}
              style={{ background: "rgba(255,255,255,0.82)", border: "1px solid rgba(255,255,255,0.95)", borderRadius: "16px", padding: "13px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "14.5px", color: "#1e293b", cursor: "pointer", textAlign: "left" }}
            >
              <span>{item}</span>
              <Sparkles size={15} color="#6366f1" />
            </button>
          ))}
        </div>

        <div style={{ position: "relative" }}>
          {plusMenuOpen && (
          <div style={{ background: "#ffffff", borderRadius:"18px", padding: "10px", marginBottom: "10px", display: "flex", gap: "8px", boxShadow: "0 10px 30px rgba(15,23,42,0.12)" }}>
              <button type="button" onClick={() => goToChat("Хочу добавить фото в книгу")} style={{ flex: 1, border: "none", background: "#f8fafc", borderRadius: "12px", padding: "10px", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                <ImagePlus size={20} color="#2563eb" />
                <span>Галерея</span>
              </button>
              <button type="button" onClick={() => goToChat("Хочу сделать снимок для книги")} style={{ flex: 1, border: "none", background: "#f8fafc", borderRadius: "12px", padding: "10px", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                <Camera size={20} color="#2563eb" />
                <span>Камера</span>
              </button>
              <button type="button" onClick={() => goToChat("Открой мою книгу воспоминаний")} style={{ flex: 1, border: "none", background: "#f8fafc", borderRadius: "12px", padding: "10px", display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", fontSize: "13px", cursor: "pointer" }}>
                <BookOpen size={20} color="#7c3aed" />
                <span>Книга</span>
              </button>
            </div>
          )}

                <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "8px", }}>
           <div style={{ background: "#ffffff", borderRadius: "24px", padding: "10px 12px", boxShadow: "0 10px 30px rgba(30,58,138,0.08)", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button type="button" onClick={() => setPlusMenuOpen((v) => !v)} title="Добавить фото или книгу" style={{ border: "none", background: "#f1f5f9", width: "36px", height: "36px", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <Plus size={20} />
              </button>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Спросите или расскажите историю…"
                style={{ flex: 1, border: "none", outline: "none", fontSize: "15px", background: "transparent", minWidth: 0 }}
              />
              <button type="button" onClick={() => goToChat(query, true)} title="Надиктовать голосом" style={{ border: "none", background: "transparent", color: "#475569", padding: "6px", cursor: "pointer" }}>
                <Mic size={20} />
              </button>
              <button type="submit" title="Отправить" style={{ width: "36px", height: "36px", borderRadius: "50%", border: "none", background: "#172554", color: "#ffffff", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <ArrowUp size={18} />
              </button>
            </div>

            </div> style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "4px", borderTop: "1px solid #f1f5f9" }}>
              <button type="button" onClick={() => { setMenuOpen(false); setAboutOpen(true); }} style={{ border: "none", background: "transparent", color: "#64748b", fontSize: "12.5px", cursor: "pointer", padding: "4px" }}>
                Как создать книгу в подарок
              </button>
              <button type="button" onClick={() => goToChat(query, true)} style={{ display: "inline-flex", alignItems: "center", gap: "8px", border: "none", background: "linear-gradient(135deg, #2563eb 0%, #6366f1 100%)", color: "#ffffff", borderRadius: "999px", padding: "6px 14px", fontSize: "12.5px", fontWeight: 600, cursor: "pointer" }}>
                <span>Общаться голосом</span>
                <AudioLines size={17} />
               </button>
            </div>
          </div>
        </form>
        </div>
      </main>
    </div>
  );
}
