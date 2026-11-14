import { useEffect } from "react";
import { useI18n } from "../i18n/LanguageContext";
import { translations } from "../i18n/translations";

const BACKEND = process.env.REACT_APP_BACKEND_URL || "";

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setLink(rel, hreflang, href) {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]`;
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    if (hreflang) el.setAttribute("hreflang", hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

// useSEO sets title, description, OG tags and hreflang alternates per page.
export function useSEO(seoKey, pathWithoutLang) {
  const { lang } = useI18n();

  useEffect(() => {
    const title = translations[lang].seo[seoKey] || translations[lang].seo.home;
    const desc = translations[lang].seo.desc;
    document.title = title;
    document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
    setMeta("name", "description", desc);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);

    const base = BACKEND;
    const clean = pathWithoutLang === "/" ? "" : pathWithoutLang;
    setLink("alternate", "pt", `${base}/pt${clean}`);
    setLink("alternate", "en", `${base}/en${clean}`);
    setLink("alternate", "x-default", `${base}/pt${clean}`);
    setLink("canonical", null, `${base}/${lang}${clean}`);
  }, [lang, seoKey, pathWithoutLang]);
}
