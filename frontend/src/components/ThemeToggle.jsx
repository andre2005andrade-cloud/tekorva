import React from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../lib/theme";
import { useI18n } from "../i18n/LanguageContext";

export function ThemeToggle({ idPrefix = "", className = "" }) {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const isLight = theme === "light";
  const label = isLight ? t("theme.dark") : t("theme.light");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      data-testid={`${idPrefix}theme-toggle`}
      data-theme-state={theme}
      className={`flex h-9 w-9 items-center justify-center rounded-sm border border-[rgba(146,153,166,0.25)] text-[#9299A6] hover:text-[#FF1744] hover:border-[#FF1744] transition-colors duration-300 ${className}`}
    >
      {isLight ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}
