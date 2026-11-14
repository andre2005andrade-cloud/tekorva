import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Target, Lightbulb, Heart, Zap } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";

const ABOUT_IMG =
  "https://images.unsplash.com/photo-1719400471588-575b23e27bd7?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1MDZ8MHwxfHNlYXJjaHwyfHx0ZWNoJTIwd29ya3NwYWNlJTIwZGFya3xlbnwwfHx8fDE3OTQ2MDE2MjV8MA&ixlib=rb-4.1.0&q=85";

const VALUE_ICONS = [Target, Lightbulb, Heart, Zap];

export default function Sobre() {
  const { t, to } = useI18n();
  useSEO("about", "/sobre");

  const values = ["v1", "v2", "v3", "v4"];

  return (
    <div data-testid="about-page">
      <section className="relative pt-[72px] overflow-hidden">
        <div className="absolute inset-0 circuit-grid opacity-50" />
        <CircuitBackground />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <Reveal>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">
                {t("about.eyebrow")}
              </p>
              <h1 className="mt-5 font-head text-4xl md:text-6xl font-extrabold tracking-tighter text-white">
                {t("about.title")}
              </h1>
              <div className="mt-8 space-y-5 text-[#9299A6] text-base md:text-lg leading-relaxed">
                <p>{t("about.p1")}</p>
                <p>{t("about.p2")}</p>
                <p className="text-white/90">{t("about.p3")}</p>
              </div>
              <Link
                to={to("/orcamento")}
                data-testid="about-quote-button"
                className="mt-9 inline-flex items-center gap-2 bg-[#FF1744] text-white font-semibold px-7 py-3.5 rounded-sm hover:bg-[#D50032] transition-colors"
              >
                {t("common.requestQuote")}
                <ArrowRight size={18} />
              </Link>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="relative">
                <div className="absolute -inset-3 border border-[#FF1744]/20 rounded-sm" aria-hidden="true" />
                <img
                  src={ABOUT_IMG}
                  alt={t("about.title")}
                  loading="lazy"
                  className="relative w-full h-[420px] object-cover rounded-sm border border-[rgba(146,153,166,0.2)] grayscale-[20%]"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* values */}
      <section className="py-24 bg-[#0B0E14] border-t border-[rgba(146,153,166,0.12)]">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <h2 className="font-head text-3xl md:text-4xl font-bold tracking-tight text-white">
              {t("about.valuesTitle")}
            </h2>
            <p className="mt-4 max-w-xl text-[#9299A6]">{t("about.valuesSubtitle")}</p>
          </Reveal>

          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((v, i) => {
              const Icon = VALUE_ICONS[i];
              return (
                <Reveal key={v} delay={i * 0.06}>
                  <div
                    data-testid={`value-card-${v}`}
                    className="h-full bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-8 hover:border-[#FF1744]/40 transition-colors"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-[rgba(146,153,166,0.2)] text-[#FF1744]">
                      <Icon size={22} strokeWidth={1.5} />
                    </div>
                    <h3 className="mt-6 font-head text-lg font-semibold text-white">{t(`about.${v}_title`)}</h3>
                    <p className="mt-2 text-sm text-[#9299A6] leading-relaxed">{t(`about.${v}_text`)}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
