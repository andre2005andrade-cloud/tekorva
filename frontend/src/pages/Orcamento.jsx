import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Send, CheckCircle2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";
import { SERVICE_TYPES } from "../data/services";
import { sendQuote } from "../lib/api";

const SERVICE_PRESET = {
  hardware: "reparacao_pc",
  montagem: "montagem",
  manutencao: "limpeza_manutencao",
  assistencia: "assistencia",
  digitais: "websites",
};

const EMPTY = { name: "", email: "", phone: "", service_type: "", equipment: "", brand_model: "", description: "", accept_privacy: false, website: "" };
const MAX_FILES = 5;
const MAX_SIZE = 5 * 1024 * 1024;

const inputClass =
  "w-full bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-4 py-3 text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744] transition-colors";

function Field({ label, error, children, required }) {
  return (
    <div>
      <label className="block text-sm text-[#9299A6] mb-2">
        {label} {required && <span className="text-[#FF1744]">*</span>}
      </label>
      {children}
      {error && <p className="mt-1.5 text-xs text-[#FF1744]" role="alert">{error}</p>}
    </div>
  );
}

export default function Orcamento() {
  const { t, to, lang } = useI18n();
  useSEO("quote", "/orcamento");
  const [params] = useSearchParams();
  const [form, setForm] = useState({ ...EMPTY, service_type: SERVICE_PRESET[params.get("servico")] || "" });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const update = (k) => (e) => clearErr(k) || setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const clearErr = (k) => setErrors((er) => { const n = { ...er }; delete n[k]; return n; });

  const onFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.some((f) => f.size > MAX_SIZE)) toast.error(t("errors.fileSize"));
    setFiles((prev) => [...prev, ...picked.filter((f) => f.size <= MAX_SIZE)].slice(0, MAX_FILES));
    e.target.value = "";
  };

  const validate = () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t("errors.required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t("errors.email");
    if (!form.service_type) errs.service_type = t("errors.required");
    if (form.description.trim().length < 5) errs.description = t("errors.required");
    if (!form.accept_privacy) errs.accept_privacy = t("errors.privacy");
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    const fd = new FormData();
    const svc = SERVICE_TYPES.find((s) => s.value === form.service_type);
    Object.entries({ ...form, service_type: svc?.pt || form.service_type, service_label: svc?.[lang] || "", lang }).forEach(([k, v]) =>
      fd.append(k, String(v))
    );
    files.forEach((f) => fd.append("photos", f));
    try {
      const res = await sendQuote(fd);
      setDone(res?.id ? String(res.id).slice(0, 8).toUpperCase() : true);
      setForm(EMPTY);
      setFiles([]);
      toast.success(t("quote.successTitle"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-testid="quote-page">
      <section className="relative pt-[72px] overflow-hidden border-b border-[rgba(146,153,166,0.12)]">
        <div className="absolute inset-0 circuit-grid opacity-50" />
        <CircuitBackground />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-20">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">{t("quote.eyebrow")}</p>
            <h1 className="mt-5 font-head text-4xl md:text-6xl font-extrabold tracking-tighter text-white">{t("quote.title")}</h1>
            <p className="mt-5 max-w-xl text-lg text-[#9299A6]">{t("quote.subtitle")}</p>
          </Reveal>
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <div className="bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-6 sm:p-10">
            {done ? (
              <div className="text-center py-12" data-testid="quote-success">
                <CheckCircle2 size={56} className="mx-auto text-[#FF1744]" />
                <h2 className="mt-6 font-head text-3xl font-bold text-white">{t("quote.successTitle")}</h2>
                <p className="mt-4 text-[#9299A6] max-w-md mx-auto">{t("quote.successText")}</p>
                {typeof done === "string" && (
                  <p className="mt-5 text-sm text-[#9299A6]" data-testid="quote-success-reference">
                    {t("track.reference")}: <span className="font-mono font-semibold text-white">{done}</span>
                  </p>
                )}
                <Link
                  to={to("/estado-reparacao") + (typeof done === "string" ? `?ref=${done}` : "")}
                  data-testid="quote-success-track-link"
                  className="mt-3 block text-sm font-semibold text-[#FF1744] hover:underline"
                >
                  {t("track.title")} →
                </Link>
                <button
                  onClick={() => setDone(false)}
                  data-testid="quote-new-request"
                  className="mt-8 inline-flex items-center gap-2 border border-[rgba(146,153,166,0.3)] text-white font-semibold px-6 py-3 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
                >
                  {t("quote.newRequest")}
                </button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-5" data-testid="quote-form" noValidate>
                <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={update("website")} className="hidden" aria-hidden="true" />
                <div className="sm:col-span-2">
                  <Field label={t("quote.fullName")} error={errors.name} required>
                    <input value={form.name} onChange={update("name")} className={inputClass} data-testid="quote-name" autoComplete="name" />
                  </Field>
                </div>
                <Field label={t("quote.email")} error={errors.email} required>
                  <input type="email" value={form.email} onChange={update("email")} className={inputClass} data-testid="quote-email" autoComplete="email" />
                </Field>
                <Field label={t("quote.phone")}>
                  <input type="tel" value={form.phone} onChange={update("phone")} className={inputClass} data-testid="quote-phone" autoComplete="tel" />
                </Field>
                <div className="sm:col-span-2">
                  <Field label={t("quote.serviceType")} error={errors.service_type} required>
                    <select value={form.service_type} onChange={update("service_type")} className={inputClass} data-testid="quote-service-type">
                      <option value="">{t("quote.serviceTypePlaceholder")}</option>
                      {SERVICE_TYPES.map((s) => (
                        <option key={s.value} value={s.value}>{s[lang]}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label={t("quote.equipment")}>
                  <input value={form.equipment} onChange={update("equipment")} className={inputClass} data-testid="quote-equipment" />
                </Field>
                <Field label={t("quote.brandModel")}>
                  <input value={form.brand_model} onChange={update("brand_model")} className={inputClass} data-testid="quote-brand-model" />
                </Field>
                <div className="sm:col-span-2">
                  <Field label={t("quote.message")} error={errors.description} required>
                    <textarea rows={5} value={form.description} onChange={update("description")} className={inputClass} data-testid="quote-description" />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-sm text-[#9299A6] mb-2">{t("quote.photos")}</p>
                  <label className="flex items-center justify-center gap-2 border border-dashed border-[rgba(146,153,166,0.35)] rounded-sm px-4 py-6 text-sm text-[#9299A6] cursor-pointer hover:border-[#FF1744] hover:text-white transition-colors">
                    <Paperclip size={18} />
                    <span>{t("quote.photosHint")}</span>
                    <input type="file" accept="image/*" multiple onChange={onFiles} className="sr-only" data-testid="quote-photos" />
                  </label>
                  {files.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {files.map((f, i) => (
                        <li key={i} className="flex items-center justify-between text-sm text-white bg-[#080A0F] border border-[rgba(146,153,166,0.15)] rounded-sm px-3 py-2">
                          <span className="truncate">{f.name}</span>
                          <button type="button" aria-label="remove" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-[#9299A6] hover:text-[#FF1744]" data-testid={`quote-remove-photo-${i}`}>
                            <X size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-start gap-3 text-sm text-[#9299A6] cursor-pointer">
                    <input type="checkbox" checked={form.accept_privacy} onChange={update("accept_privacy")} className="mt-0.5 h-4 w-4 accent-[#FF1744]" data-testid="quote-privacy" />
                    <span>
                      {t("quote.privacy")}{" "}
                      <Link to={to("/legal/privacidade")} target="_blank" className="text-white underline hover:text-[#FF1744]">
                        {t("quote.privacyLink")}
                      </Link>
                    </span>
                  </label>
                  {errors.accept_privacy && <p className="mt-1.5 text-xs text-[#FF1744]" role="alert">{errors.accept_privacy}</p>}
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={loading} data-testid="quote-submit" className="w-full inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-6 py-4 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60">
                    <Send size={18} />
                    {loading ? t("quote.submitting") : t("quote.submit")}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
