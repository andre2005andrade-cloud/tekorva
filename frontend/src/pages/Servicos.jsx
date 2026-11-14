import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { SERVICES } from "../data/services";
import { getIcon } from "../lib/icons";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";

const DETAIL_IMG =
  "https://images.unsplash.com/photo-1696710257827-75e2e5954059?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTV8MHwxfHNlYXJjaHwyfHxjdXN0b20lMjBwYyUyMGJ1aWxkfGVufDB8fHx8MTc5NDYwMTYyOXww&ixlib=rb-4.1.0&q=85";

export default function Servicos() {
  const { t, to, lang } = useI18n();
  useSEO("services", "/servicos");

  return (
    <div data-testid="services-page">
      {/* header */}
      <section className="relative pt-[72px] overflow-hidden border-b border-[rgba(146,153,166,0.12)]">
        <div className="absolute inset-0 circuit-grid opacity-50" />
        <CircuitBackground />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-24">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">
              {t("servicesPage.eyebrow")}
            </p>
            <h1 className="mt-5 font-head text-4xl md:text-6xl font-extrabold tracking-tighter text-white max-w-3xl">
              {t("servicesPage.title")}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-[#9299A6] leading-relaxed">
              {t("servicesPage.subtitle")}
            </p>
          </Reveal>
        </div>
      </section>

      {/* detailed services */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 space-y-6">
          {SERVICES.map((s, i) => {
            const Icon = getIcon(s.icon);
            const data = s[lang];
            return (
              <Reveal key={s.id} delay={0.04}>
                <article
                  id={s.id}
                  data-testid={`service-detail-${s.id}`}
                  className="scroll-mt-28 bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-8 lg:p-12"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                    <div className="lg:col-span-1">
                      <div className="flex h-14 w-14 items-center justify-center rounded-sm border border-[#FF1744]/40 text-[#FF1744]">
                        <Icon size={26} strokeWidth={1.5} />
                      </div>
                      <h2 className="mt-6 font-head text-2xl md:text-3xl font-bold text-white">{data.title}</h2>
                      <p className="mt-4 text-[#9299A6] leading-relaxed">{data.description}</p>
                      <Link
                        to={to("/orcamento") + `?servico=${s.id}`}
                        data-testid={`service-quote-${s.id}`}
                        className="mt-7 inline-flex items-center gap-2 bg-[#FF1744] text-white text-sm font-semibold px-6 py-3 rounded-sm hover:bg-[#D50032] transition-colors"
                      >
                        {t("common.requestQuote")}
                        <ArrowRight size={16} />
                      </Link>
                    </div>

                    <div className="lg:col-span-2 lg:border-l lg:border-[rgba(146,153,166,0.15)] lg:pl-10">
                      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#9299A6]">
                        {t("servicesPage.included")}
                      </p>
                      <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                        {data.items.map((item) => (
                          <li key={item} className="flex items-start gap-3 text-sm text-white/90">
                            <Check size={16} className="mt-0.5 text-[#FF1744] shrink-0" strokeWidth={2.5} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* CTA band with image */}
      <section className="relative py-20 border-t border-[rgba(146,153,166,0.12)] overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url(${DETAIL_IMG})` }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-[#080A0F]/80" />
        <div className="relative mx-auto max-w-4xl px-5 sm:px-8 text-center">
          <h2 className="font-head text-3xl md:text-4xl font-bold text-white">{t("home.ctaTitle")}</h2>
          <p className="mt-4 text-[#9299A6]">{t("home.ctaText")}</p>
          <Link
            to={to("/orcamento")}
            data-testid="services-cta-button"
            className="mt-8 inline-flex items-center gap-2 bg-[#FF1744] text-white font-semibold px-7 py-3.5 rounded-sm hover:bg-[#D50032] transition-colors glow-red"
          >
            {t("common.requestSupport")}
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </div>
  );
}
