import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, CheckCircle2, Circle, PackageCheck, RotateCcw, Star } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";
import { checkRepairStatus, rateRepair } from "../lib/api";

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

function Stars({ value, onPick, size = 28 }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex gap-1" onMouseLeave={() => setHover(0)} role={onPick ? "radiogroup" : undefined}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star size={size} className={n <= shown ? "text-[#FF1744] fill-current" : "text-[#2A2F3A]"} />;
        return onPick ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}/5`}
            onMouseEnter={() => setHover(n)} onClick={() => onPick(n)} data-testid={`track-rating-star-${n}`}
            className="p-0.5 transition-transform hover:scale-110">
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </div>
  );
}

function Rating({ data, creds, onRated }) {
  const { t } = useI18n();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    if (window.location.hash === "#avaliar") ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  const rated = data?.rating;

  const submit = async () => {
    if (!stars) return setError(t("track.rate.pick"));
    setSending(true);
    setError("");
    try {
      onRated(await rateRepair({ ...creds, stars, comment: comment.trim() }));
    } catch (err) {
      setError(err?.response?.data?.detail === "already_rated" ? t("track.rate.already") : t("errors.generic"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div id="avaliar" ref={ref} className="mt-8 border-t border-[rgba(146,153,166,0.12)] pt-6" data-testid="track-rating">
      <p className="font-head text-lg font-bold text-white">{rated ? t("track.rate.thanks") : t("track.rate.title")}</p>
      {rated ? (
        <div className="mt-3" data-testid="track-rating-done">
          <Stars value={rated.stars} size={22} />
          {rated.comment && <p className="mt-3 text-sm text-[#9299A6] italic whitespace-pre-wrap">“{rated.comment}”</p>}
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <p className="text-sm text-[#9299A6]">{t("track.rate.subtitle")}</p>
          <Stars value={stars} onPick={(n) => { setStars(n); setError(""); }} />
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3}
            placeholder={t("track.rate.comment")} className={inputClass} data-testid="track-rating-comment" />
          {error && <p className="text-sm text-[#FF1744]" role="alert" data-testid="track-rating-error">{error}</p>}
          <button type="button" onClick={submit} disabled={sending} data-testid="track-rating-submit"
            className="inline-flex items-center gap-2 bg-[#FF1744] text-white font-semibold px-6 py-3 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60">
            <Star size={16} /> {sending ? t("track.rate.sending") : t("track.rate.submit")}
          </button>
        </div>
      )}
    </div>
  );
}

function Result({ data, creds, onRated, onReset }) {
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

      {data?.stage === "delivered" && <Rating data={data} creds={creds} onRated={onRated} />}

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
  const [form, setForm] = useState({ reference: params.get("ref") || "", email: params.get("email") || "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [creds, setCreds] = useState(null);

  const update = (k) => (e) => {
    setErrors((er) => ({ ...er, [k]: undefined }));
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const lookup = async (values) => {
    setLoading(true);
    setError("");
    const payload = { reference: values.reference.trim(), email: values.email.trim() };
    try {
      setData(await checkRepairStatus(payload));
      setCreds(payload);
    } catch (err) {
      const code = err?.response?.status;
      setError(code === 404 ? t("track.notFound") : code === 429 ? t("track.tooMany") : t("errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  // Link from an email (?ref=...&email=...) opens the status straight away.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || !form.reference || !form.email) return;
    autoRan.current = true;
    lookup(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.reference.replace(/[^0-9a-f]/gi, "").length < 6) errs.reference = t("track.refShort");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = t("errors.email");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    lookup(form);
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
              <Result data={data} creds={creds} onRated={setData} onReset={() => { setData(null); setCreds(null); setForm({ reference: "", email: "" }); }} />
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
