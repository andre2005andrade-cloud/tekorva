import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, UserCheck, Puzzle, ShieldCheck, Gem } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { SERVICES } from "../data/services";
import { getIcon } from "../lib/icons";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";

const HERO_IMG =
  "https://images.unsplash.com/photo-1580584126903-c17d41830450?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxNzV8MHwxfHNlYXJjaHwzfHxjaXJjdWl0JTIwYm9hcmQlMjBkYXJrfGVufDB8fHx8MTc5NDYwMTYyNXww&ixlib=rb-4.1.0&q=85";

const WHY_ICONS = [UserCheck, Puzzle, ShieldCheck, Gem];

export default function Home() {
  const { t, to, lang } = useI18n();
  useSEO("home", "/");

  const whyKeys = ["a", "b", "c", "d"];

  return (
    <div data-testid="home-page">
      {/* HERO */}
      <section className="relative overflow-hidden pt-[72px]">
        <div className="absolute inset-0 circuit-grid opacity-60" />
        <CircuitBackground />
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_IMG})` }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#080A0F]/70 via-[#080A0F]/85 to-[#080A0F]" />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-28 md:py-40">
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]"
          >
            <span className="h-px w-8 bg-[#FF1744]" />
            {t("home.heroEyebrow")}
          </motion.p>

          <h1 className="mt-6 font-head font-extrabold tracking-tighter text-5xl sm:text-6xl lg:text-7xl leading-[0.95] text-white max-w-4xl">
            {[t("home.heroTitle1"), t("home.heroTitle2"), t("home.heroTitle3")].map((line, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.12 }}
                className="block"
              >
                {i === 2 ? <span className="text-[#FF1744]">{line}</span> : line}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="mt-7 max-w-xl text-base sm:text-lg text-[#9299A6] leading-relaxed"
          >
            {t("home.heroSubtitle")}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.65 }}
            className="mt-10 flex flex-col sm:flex-row gap-4"
          >
            <Link
              to={to("/servicos")}
              data-testid="hero-services-button"
              className="group inline-flex items-center justify-center gap-2 bg-transparent border border-[rgba(146,153,166,0.3)] text-white font-semibold px-7 py-3.5 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
            >
              {t("common.viewServices")}
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              to={to("/orcamento")}
              data-testid="hero-quote-button"
              className="group inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-7 py-3.5 rounded-sm hover:bg-[#D50032] transition-colors glow-red"
            >
              {t("common.requestQuote")}
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="relative py-24 border-t border-[rgba(146,153,166,0.12)]">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">
              {t("home.servicesEyebrow")}
            </p>
            <div className="mt-4 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
              <h2 className="font-head text-4xl md:text-5xl font-bold tracking-tight text-white">
                {t("home.servicesTitle")}
              </h2>
              <p className="max-w-md text-[#9299A6] leading-relaxed">{t("home.servicesSubtitle")}</p>
            </div>
          </Reveal>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICES.map((s, i) => {
              const Icon = getIcon(s.icon);
              return (
                <Reveal key={s.id} delay={i * 0.06}>
                  <div
                    data-testid={`home-service-card-${s.id}`}
                    className="group h-full flex flex-col bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-8 transition-all duration-300 hover:-translate-y-1 hover:border-[#FF1744]/40"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-[rgba(146,153,166,0.2)] text-[#FF1744] group-hover:border-[#FF1744]/50 transition-colors">
                      <Icon size={22} strokeWidth={1.5} />
                    </div>
                    <h3 className="mt-6 font-head text-xl font-semibold text-white">{s[lang].title}</h3>
                    <p className="mt-3 text-sm text-[#9299A6] leading-relaxed flex-1">{s[lang].short}</p>
                    <Link
                      to={to("/servicos") + `#${s.id}`}
                      data-testid={`home-service-link-${s.id}`}
                      className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#FF1744] transition-colors"
                    >
                      {t("common.knowMore")}
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </Reveal>
              );
            })}
            <Reveal delay={0.3}>
              <Link
                to={to("/orcamento")}
                data-testid="home-service-cta-tile"
                className="group relative h-full min-h-[260px] flex flex-col justify-between overflow-hidden border border-[#FF1744]/40 rounded-sm p-8 hover:bg-[#FF1744] transition-colors duration-300"
              >
                <CircuitBackground className="opacity-60 group-hover:opacity-0 transition-opacity" />
                <p className="relative text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744] group-hover:text-white">
                  {t("home.heroEyebrow")}
                </p>
                <div className="relative">
                  <h3 className="font-head text-2xl font-bold text-white">{t("home.ctaTitle")}</h3>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white">
                    {t("common.requestQuote")}
                    <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* WHY */}
      <section className="relative py-24 bg-[#0B0E14] border-t border-[rgba(146,153,166,0.12)]">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">
              {t("home.whyEyebrow")}
            </p>
            <h2 className="mt-4 font-head text-4xl md:text-5xl font-bold tracking-tight text-white max-w-2xl">
              {t("home.whyTitle")}
            </h2>
          </Reveal>

          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {whyKeys.map((k, i) => {
              const Icon = WHY_ICONS[i];
              return (
                <Reveal key={k} delay={i * 0.06}>
                  <div className="h-full border-t border-[rgba(146,153,166,0.2)] pt-6" data-testid={`why-card-${k}`}>
                    <Icon size={28} strokeWidth={1.5} className="text-[#FF1744]" />
                    <h3 className="mt-5 font-head text-lg font-semibold text-white">{t(`why.${k}_title`)}</h3>
                    <p className="mt-2 text-sm text-[#9299A6] leading-relaxed">{t(`why.${k}_text`)}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative py-24 border-t border-[rgba(146,153,166,0.12)] overflow-hidden">
        <CircuitBackground className="opacity-70" />
        <div className="relative mx-auto max-w-4xl px-5 sm:px-8 text-center">
          <Reveal>
            <h2 className="font-head text-4xl md:text-5xl font-bold tracking-tight text-white">
              {t("home.ctaTitle")}
            </h2>
            <p className="mt-5 text-lg text-[#9299A6] max-w-2xl mx-auto">{t("home.ctaText")}</p>
            <Link
              to={to("/orcamento")}
              data-testid="cta-support-button"
              className="mt-9 inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-8 py-4 rounded-sm hover:bg-[#D50032] transition-colors glow-red"
            >
              {t("common.requestSupport")}
              <ArrowRight size={18} />
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
