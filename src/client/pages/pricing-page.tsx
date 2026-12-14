import { ArrowLeft, ArrowRight, Check, Coins, Crown, Heart, Mic, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authClient } from "../auth-client";

const plans = [
  {
    id: "free",
    name: "Пробная глава",
    price: "0 ₽",
    period: "бесплатно при входе",
    description: "Познакомьтесь с личным биографом за чашкой чая и создайте первую главу Книги памяти.",
    badge: "",
    features: [
      "80 стартовых кредитов сразу после регистрации",
      "Живая беседа голосом без рук (как с Алисой)",
      "1 полная глава Книги памяти (1–2 страницы)",
      "Бесплатное прослушивание главы в браузере",
      "Закрытый личный архив с защитой приватности",
    ],
    buttonText: "Начать бесплатно",
  },
  {
    id: "credits",
    name: "Конструктор поштучно",
    price: "690 ₽",
    period: "за 750 кредитов",
    description: "Выгоднее любых аналогов: покупайте кредиты и тратьте только на нужные вам функции.",
    badge: "Хит выбора",
    features: [
      "750 кредитов (или 1 600 кредитов за 1 390 ₽)",
      "1 глава Книги памяти (1–2 стр.) — 40 кредитов",
      "Оживление 1 старой фотографии — 45 кредитов",
      "Озвучка диктором (1 000 зн.) — 20 кредитов",
      "Свой голос + озвучка (1 000 зн.) — 250 кредитов",
    ],
    buttonText: "Выбрать пакет • 690 ₽",
  },
  {
    id: "all-in",
    name: "Всё включено",
    price: "2 490 ₽",
    period: "3 800 кредитов (выгода 1 310 ₽)",
    description: "Дешевле на 35%, чем поштучно! Полный набор для большой Книги памяти и живого фильма.",
    badge: "Выгодно",
    features: [
      "Сразу 3 800 кредитов по цене 2 490 ₽",
      "Полная Книга памяти (15 глав по всем 4 темам)",
      "Озвучка поздравлений и глав вашим голосом",
      "Оживление до 25 старых семейных фотографий",
      "Сборка готовой презентации в редакторе (300 кр.)",
    ],
    buttonText: "Выбрать «Всё включено»",
  },
];

const creditRates = [
  { action: "Написание 1 главы Книги памяти (1–2 стр.)", cost: "40 кр." },
  { action: "Оживление 1 старой семейной фотографии", cost: "45 кр." },
  { action: "Озвучка главы диктором (до 1 000 знаков)", cost: "20 кр." },
  { action: "Озвучка своим голосом (до 1 000 знаков)", cost: "250 кр." },
  { action: "Сборка видеопрезентации в редакторе", cost: "300 кр." },
];

export function PricingPage() {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  const handleSelect = (planId: string, planName: string) => {
    if (planId === "free") {
      navigate(session?.user ? "/app" : "/sign-up?redirect=%2Fapp");
      return;
    }
    setSelectedPlan(planName);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f7f4ef", color: "#3b2f2a", paddingBottom: "80px" }}>
      <header className="shell-width" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 0", borderBottom: "1px solid rgba(59, 47, 42, 0.1)", marginBottom: "32px" }}>
        <Link to="/" style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 800, fontSize: "17px" }}>
          <Crown size={18} style={{ color: "#9c7a54" }} />
          <span>Книга Семьи</span>
        </Link>
        <Link to="/" className="button button-light" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
          <ArrowLeft size={15} /> На главную
        </Link>
      </header>

      <main className="shell-width" style={{ maxWidth: "1040px", margin: "0 auto" }}>
        <div style={{ textAlign: "center", maxWidth: "620px", margin: "0 auto 36px" }}>
          <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "10px", color: "#8c6a43" }}>
            <Sparkles size={13} /> ВЫГОДНЕЕ КОНКУРЕНТОВ • БЕЗ ПОДПИСОК
          </span>
          <h1 style={{ fontSize: "clamp(1.85rem, 4.5vw, 2.7rem)", margin: "0 0 12px", color: "#2c221e" }}>
            Тарифы на Книгу памяти
          </h1>
          <p style={{ margin: 0, fontSize: "15px", lineHeight: 1.55, color: "#635248" }}>
            Попробуйте бесплатно: создайте первую главу уже сейчас. Покупайте кредиты поштучно или берите полный пакет со скидкой 35%.
          </p>
        </div>

        {selectedPlan && (
          <div style={{ maxWidth: "640px", margin: "0 auto 28px", padding: "20px 24px", borderRadius: "16px", background: "#28211d", border: "1px solid #d4af7a", color: "#f7f4ef", textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "#d4af7a", fontWeight: 700, marginBottom: "8px" }}>
              <Heart size={16} />
              <span>Вы выбрали «{selectedPlan}»</span>
            </div>
            <p style={{ margin: "0 0 14px", fontSize: "14px", lineHeight: 1.5, color: "#c7b9ae" }}>
              Мы открываем доступ к пакетам по очереди для первых участников проекта. Нажмите кнопку ниже, чтобы забронировать тариф и получить ссылку на оплату.
            </p>
            <Link to={`/app/new?q=${encodeURIComponent(`Здравствуйте! Хочу забронировать тариф «${selectedPlan}».`)}`} style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "11px 22px", borderRadius: "10px", background: "#e5c185", color: "#2c221e", fontWeight: 700, fontSize: "14px" }}>
              <span>Забронировать тариф</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "18px", marginBottom: "36px" }}>
          {plans.map((plan) => {
            const dark = plan.id !== "free";
            return (
              <article key={plan.id} style={{ borderRadius: "20px", padding: "26px 22px", background: dark ? "#28211d" : "#ffffff", color: dark ? "#f7f4ef" : "#2c221e", border: plan.id === "all-in" ? "2px solid #d4af7a" : "1px solid rgba(59, 47, 42, 0.14)", display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: "0 14px 34px rgba(59, 47, 42, 0.08)" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "17px", fontWeight: 750 }}>{plan.name}</span>
                    {plan.badge && <span style={{ padding: "4px 10px", borderRadius: "999px", background: "#e5c185", color: "#2c221e", fontSize: "11px", fontWeight: 750 }}>{plan.badge}</span>}
                  </div>
                  <div style={{ marginBottom: "12px" }}>
                    <strong style={{ fontSize: "32px", fontWeight: 800, color: dark ? "#e5c185" : "#2c221e" }}>{plan.price}</strong>{" "}
                    <span style={{ fontSize: "13px", opacity: 0.78 }}>/ {plan.period}</span>
                  </div>
                  <p style={{ fontSize: "13.5px", lineHeight: 1.5, opacity: 0.85, margin: "0 0 18px" }}>{plan.description}</p>
                  <ul style={{ listStyle: "none", padding: 0, margin: "0 0 22px", display: "flex", flexDirection: "column", gap: "9px" }}>
                    {plan.features.map((feat) => (
                      <li key={feat} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13.5px", lineHeight: 1.4 }}>
                        <Check size={16} style={{ color: dark ? "#d4af7a" : "#9c7a54", flexShrink: 0, marginTop: "2px" }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button type="button" onClick={() => handleSelect(plan.id, plan.name)} style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "none", background: dark ? "#e5c185" : "#3b2f2a", color: dark ? "#2c221e" : "#fbf9f5", fontSize: "14px", fontWeight: 750, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                  {plan.id === "all-in" && <Mic size={16} />}
                  <span>{plan.buttonText}</span>
                  <ArrowRight size={16} />
                </button>
              </article>
            );
          })}
        </div>

        <div style={{ borderRadius: "18px", background: "#ffffff", border: "1px solid rgba(59, 47, 42, 0.14)", padding: "22px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 750, fontSize: "15px", marginBottom: "14px", color: "#2c221e" }}>
            <Coins size={17} style={{ color: "#9c7a54" }} />
            <span>Прозрачный расход кредитов (1 кредит = 1 ₽)</span>
          </div>
          <div style={{ display: "grid", gap: "10px" }}>
            {creditRates.map((row) => (
              <div key={row.action} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "8px", borderBottom: "1px solid rgba(59, 47, 42, 0.08)", fontSize: "13.5px" }}>
                <span>{row.action}</span>
                <strong style={{ color: "#8c6a43", whiteSpace: "nowrap", marginLeft: "12px" }}>{row.cost}</strong>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
