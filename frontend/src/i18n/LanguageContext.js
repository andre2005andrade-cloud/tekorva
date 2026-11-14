import React, { createContext, useContext, useCallback, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { translations } from "./translations";

export const LANGS = ["pt", "en"];
export const DEFAULT_LANG = "pt";

const LanguageContext = createContext(null);

function getByPath(obj, path) {
  return path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

export function LanguageProvider({ children }) {
  const { lang: rawLang } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const lang = LANGS.includes(rawLang) ? rawLang : DEFAULT_LANG;

  const t = useCallback(
    (path) => {
      const value = getByPath(translations[lang], path);
      if (value === undefined) {
        const fallback = getByPath(translations[DEFAULT_LANG], path);
        return fallback === undefined ? path : fallback;
      }
      return value;
    },
    [lang]
  );

  const setLang = useCallback(
    (next) => {
      if (!LANGS.includes(next) || next === lang) return;
      try {
        localStorage.setItem("teknova_lang", next);
      } catch (e) {
        /* ignore */
      }
      const segments = location.pathname.split("/").filter(Boolean);
      if (LANGS.includes(segments[0])) {
        segments[0] = next;
      } else {
        segments.unshift(next);
      }
      navigate("/" + segments.join("/") + location.search, { replace: false });
    },
    [lang, location, navigate]
  );

  // Build a path with the current language prefix
  const to = useCallback((path) => `/${lang}${path === "/" ? "" : path}` || `/${lang}`, [lang]);

  const value = useMemo(() => ({ lang, t, setLang, to }), [lang, t, setLang, to]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}
