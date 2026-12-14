import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { i18n, t } = useTranslation();
  const current = i18n.resolvedLanguage ?? "ru";
  const language = current.startsWith("zh") ? "zh-CN" : current.startsWith("en") ? "en" : "ru";

  return (
    <label className={`language-switcher ${className}`.trim()}>
      <Languages size={15} />
      <span className="sr-only">{t("Language")}</span>
      <select
        aria-label={t("Language")}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
        value={language}
      >
        <option value="ru">Русский</option>
        <option value="en">English</option>
        <option value="zh-CN">中文</option>
      </select>
    </label>
  );
}
