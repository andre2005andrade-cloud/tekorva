import React from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";

export default function Legal() {
  const { doc } = useParams();
  const { t } = useI18n();
  const isTerms = doc === "termos";
  useSEO("legal", `/legal/${isTerms ? "termos" : "privacidade"}`);
  const sections = t(isTerms ? "legal.termsBody" : "legal.privacyBody");

  return (
    <div data-testid="legal-page" className="pt-[72px]">
      <section className="mx-auto max-w-3xl px-5 sm:px-8 py-20">
        <h1 className="font-head text-4xl md:text-5xl font-extrabold tracking-tighter text-white" data-testid="legal-title">
          {t(isTerms ? "legal.termsTitle" : "legal.privacyTitle")}
        </h1>
        <div className="mt-8 flex items-start gap-3 border border-[#FF1744]/30 bg-[#FF1744]/5 rounded-sm p-4 text-sm text-[#9299A6]">
          <AlertTriangle size={18} className="text-[#FF1744] shrink-0 mt-0.5" />
          <p>{t("legal.disclaimer")}</p>
        </div>
        <div className="mt-12 space-y-10">
          {sections.map(([title, body], i) => (
            <div key={title}>
              <h2 className="font-head text-xl font-semibold text-white">
                <span className="text-[#FF1744] mr-3">{String(i + 1).padStart(2, "0")}</span>
                {title}
              </h2>
              <p className="mt-3 text-[#9299A6] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
