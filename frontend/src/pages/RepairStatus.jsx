import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, CheckCircle2, Circle, PackageCheck, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";
import { checkRepairStatus } from "../lib/api";

const STAGES = ["received", "diagnosis", "waiting_parts", "repairing", "ready", "delivered"];

const inputClass =
  "w-full bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-4 py-3 text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744] transition-colors";

function formatDate(iso, lang) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(lang === "en" ? "en-GB" : "pt-PT", { dateStyle: "medium", timeStyle: "short" });
}

function Timeline({ stage }) {
  const { t } = useI18n();
  const current = STAGES.indexOf(stage);
  return (
    <ol className="mt-6 space-y-0" data-testid="track-timeline">
      {STAGES.map((s, i) => {
        const reached = current >= 0 && i <= current;
        const isCurrent = i === current;
        return (
          <li key={s} className="flex items-start gap-4" data-testid={`track-step-${s}`} data-reached={reached}>
            <div className="flex flex-col items-center">
              {reached ? (
                <CheckCircle2 size={22} className="text-[#FF1744]" />
              ) : (
                <Circle size={22} className="text-[#2A2F3A]" />
              )}
              {i < STAGES.length - 1 && (
                <span className={`w-px h-7 ${i < current ? "bg-[#FF1744]" : "bg-[rgba(146,153,166,0.25)]"}`} />
              )}
            </div>
            <span className={`text-sm pt-0.5 ${isCurrent ? "font-semibold text-white" : reached ? "text-white" : "text-[#9299A6]"}`}>
              {t(`track.stages.${s}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Result({ data, onReset }) {
  const { t, lang, to } = useI18n();
  const history = Array.isArray(data?.stage_history) ? [...data.stage_history].reverse() : [];
  const device = [data?.equipment, data?.brand_model].filter(Boolean).join(" · ") || data?.service_type;
  return (
    <div data-testid="track-result">
      <p className="text-xs uppercase tracking-wider text-[#9299A6]">{t("track.result")}</p>
      <p className="mt-1 font-mono text-2xl font-bold text-white" data-testid="track-result-reference">#{data?.reference}</p>
      {device && <p className="mt-1 text-[#9299A6]" data-testid="track-result-device">{device}</p>}
      {data?.created_at && (
        <p className="mt-1 text-xs text-[#9299A6]">{t("track.submitted")} {formatDate(data.created_at, lang)}</p>
      )}

      <div className="mt-6 border border-[#FF1744]/40 bg-[#FF1744]/5 rounded-sm p-4" data-testid="track-current-stage">
        <p className="text-xs uppercase tracking-wider text-[#9299A6]">{t("track.current")}</p>
        <p className="mt-1 font-head text-xl font-bold text-white">
          {data?.stage ? t(`track.stages.${data.stage}`) : t("track.pending")}
        </p>
        {data?.stage === "ready" && (
          <p className="mt-2 flex items-center gap-2 text-sm text-white">
            <PackageCheck size={16} className="text-[#FF1744]" /> {t("track.readyNote")}
          </p>
        )}
      </div>

      <Timeline stage={data?.stage} />

      {history.length > 0 && (
        <div className="mt-8">
          <p className="text-xs uppercase tracking-wider text-[#9299A6]">{t("track.history")}</p>
          <ul className="mt-3 space-y-2 text-sm" data-testid="track-history">
            {history.map((h, i) => (
              <li key={i} className="flex justify-between gap-4 border-b border-[rgba(146,153,166,0.12)] pb-2">
                <span className="text-white">{t(`track.stages.${h.stage}`)}</span>
                <span className="text-[#9299A6] text-right">{formatDate(h.at, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={onReset}
          data-testid="track-another"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF1744] hover:underline"
        >
          <RotateCcw size={15} /> {t("track.another")}
        </button>
        <Link to={to("/contactos")} className="text-sm text-[#9299A6] hover:text-white transition-colors" data-testid="track-help-link">
          {t("track.help")} →
        </Link>
      </div>
    </div>
  );
}

export default function RepairStatus() {
  const { t } = useI18n();
  useSEO("track", "/estado-reparacao");
  const [params] = useSearchParams();
  const [form, setForm] = useState({ reference: params.get("ref") || "", email: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const update = (k) => (e) => {
    setErrors((er) => ({ ...er, [k]: undefined }));
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.reference.replace(/[^0-9a-f]/gi, "").length < 6) errs.reference = t("track.refShort");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = t("errors.email");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    setError("");
    try {
      setData(await checkRepairStatus({ reference: form.reference.trim(), email: form.email.trim() }));
    } catch (err) {
      const code = err?.response?.status;
      setError(code === 404 ? t("track.notFound") : code === 429 ? t("track.tooMany") : t("errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-testid="repair-status-page">
      <section className="relative pt-[72px] overflow-hidden border-b border-[rgba(146,153,166,0.12)]">
        <div className="absolute inset-0 circuit-grid opacity-50" />
        <CircuitBackground />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-20">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">{t("track.eyebrow")}</p>
            <h1 className="mt-5 font-head text-4xl md:text-6xl font-extrabold tracking-tighter text-white">{t("track.title")}</h1>
            <p className="mt-5 max-w-xl text-lg text-[#9299A6]">{t("track.subtitle")}</p>
          </Reveal>
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-2xl px-5 sm:px-8">
          <div className="bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-6 sm:p-10">
            {data ? (
              <Result data={data} onReset={() => { setData(null); setForm({ reference: "", email: "" }); }} />
            ) : (
              <form onSubmit={onSubmit} className="space-y-5" data-testid="track-form" noValidate>
                <div>
                  <label className="block text-sm text-[#9299A6] mb-2" htmlFor="track-ref">{t("track.reference")}</label>
                  <input id="track-ref" value={form.reference} onChange={update("reference")} placeholder="01F83E3C"
                    className={`${inputClass} font-mono uppercase`} data-testid="track-reference-input" autoComplete="off" />
                  <p className="mt-1.5 text-xs text-[#9299A6]">{t("track.referenceHint")}</p>
                  {errors.reference && <p className="mt-1 text-xs text-[#FF1744]">{errors.reference}</p>}
                </div>
                <div>
                  <label className="block text-sm text-[#9299A6] mb-2" htmlFor="track-email">{t("track.email")}</label>
                  <input id="track-email" type="email" value={form.email} onChange={update("email")}
                    className={inputClass} data-testid="track-email-input" autoComplete="email" />
                  {errors.email && <p className="mt-1.5 text-xs text-[#FF1744]">{errors.email}</p>}
                </div>
                {error && (
                  <p className="text-sm text-[#FF1744] border border-[#FF1744]/30 rounded-sm px-4 py-3" role="alert" data-testid="track-error">
                    {error}
                  </p>
                )}
                <button type="submit" disabled={loading} data-testid="track-submit"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-6 py-3.5 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60">
                  <Search size={18} />
                  {loading ? t("track.searching") : t("track.submit")}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
