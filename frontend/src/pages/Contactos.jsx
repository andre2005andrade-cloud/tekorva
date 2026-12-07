import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Mail, Phone, MapPin, Clock, MessageCircle, Send, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../i18n/LanguageContext";
import { useSEO } from "../lib/useSEO";
import { CircuitBackground } from "../components/CircuitBackground";
import { Reveal } from "../components/Reveal";
import { sendContact } from "../lib/api";

export default function Contactos() {
  const { t, lang } = useI18n();
  const { config } = useOutletContext();
  useSEO("contact", "/contactos");

  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const update = (k) => (e) => clearErr(k) || setForm((f) => ({ ...f, [k]: e.target.value }));
  const clearErr = (k) => setErrors((er) => { const n = { ...er }; delete n[k]; return n; });

  const validate = () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t("errors.required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t("errors.email");
    if (form.message.trim().length < 5) errs.message = t("errors.required");
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await sendContact({ ...form, lang });
      setDone(true);
      toast.success(t("contact.successTitle"));
      setForm({ name: "", email: "", phone: "", message: "", website: "" });
    } catch (err) {
      toast.error(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  };

  const whatsappUrl = config?.whatsapp ? `https://wa.me/${config.whatsapp.replace(/\D/g, "")}` : null;

  const infoItems = [
    config?.email && { Icon: Mail, label: t("contact.email"), value: config.email, href: `mailto:${config.email}` },
    config?.phone && { Icon: Phone, label: t("contact.phone"), value: config.phone, href: `tel:${config.phone.replace(/\s/g, "")}` },
    config?.location && { Icon: MapPin, label: t("contact.location"), value: config.location },
    config?.hours?.[lang] && { Icon: Clock, label: t("contact.hours"), value: config.hours[lang], multiline: true },
  ].filter(Boolean);

  const inputClass =
    "w-full bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-4 py-3 text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744] transition-colors";

  return (
    <div data-testid="contact-page">
      <section className="relative pt-[72px] overflow-hidden border-b border-[rgba(146,153,166,0.12)]">
        <div className="absolute inset-0 circuit-grid opacity-50" />
        <CircuitBackground />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 py-20">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">{t("contact.eyebrow")}</p>
            <h1 className="mt-5 font-head text-4xl md:text-6xl font-extrabold tracking-tighter text-white">
              {t("contact.title")}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-[#9299A6]">{t("contact.subtitle")}</p>
          </Reveal>
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* info */}
          <Reveal>
            <div>
              <h2 className="font-head text-2xl font-bold text-white">{t("contact.infoTitle")}</h2>
              <div className="mt-8 space-y-5">
                {infoItems.map((item, i) => (
                  <div key={i} className="flex items-start gap-4" data-testid={`contact-info-${i}`}>
                    <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-[rgba(146,153,166,0.2)] text-[#FF1744] shrink-0">
                      <item.Icon size={18} strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#9299A6]">{item.label}</p>
                      {item.href ? (
                        <a href={item.href} className="text-white hover:text-[#FF1744] transition-colors break-all">
                          {item.value}
                        </a>
                      ) : (
                        <p className={`text-white ${item.multiline ? "whitespace-pre-line" : ""}`}>{item.value}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="whatsapp-button"
                  className="mt-9 inline-flex items-center gap-3 bg-transparent border border-[#FF1744]/50 text-white font-semibold px-6 py-3.5 rounded-sm hover:bg-[#FF1744] transition-colors"
                >
                  <MessageCircle size={20} />
                  {t("contact.whatsapp")}
                </a>
              )}
            </div>
          </Reveal>

          {/* form */}
          <Reveal delay={0.1}>
            <div className="bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm p-8">
              {done ? (
                <div className="text-center py-10" data-testid="contact-success">
                  <CheckCircle2 size={48} className="mx-auto text-[#FF1744]" />
                  <h3 className="mt-5 font-head text-2xl font-bold text-white">{t("contact.successTitle")}</h3>
                  <p className="mt-3 text-[#9299A6]">{t("contact.successText")}</p>
                  <button
                    onClick={() => setDone(false)}
                    data-testid="contact-reset"
                    className="mt-6 text-sm font-semibold text-[#FF1744] hover:underline"
                  >
                    {t("contact.another")}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-5" data-testid="contact-form" noValidate>
                  <h2 className="font-head text-xl font-bold text-white">{t("contact.formTitle")}</h2>
                  {/* honeypot */}
                  <input
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={form.website}
                    onChange={update("website")}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <div>
                    <label className="block text-sm text-[#9299A6] mb-2">{t("quote.fullName")}</label>
                    <input value={form.name} onChange={update("name")} className={inputClass} data-testid="contact-name" />
                    {errors.name && <p className="mt-1.5 text-xs text-[#FF1744]">{errors.name}</p>}
                  </div>
                  <div>
                    <label className="block text-sm text-[#9299A6] mb-2">{t("quote.email")}</label>
                    <input type="email" value={form.email} onChange={update("email")} className={inputClass} data-testid="contact-email" />
                    {errors.email && <p className="mt-1.5 text-xs text-[#FF1744]">{errors.email}</p>}
                  </div>
                  <div>
                    <label className="block text-sm text-[#9299A6] mb-2">{t("quote.phone")}</label>
                    <input value={form.phone} onChange={update("phone")} className={inputClass} data-testid="contact-phone" />
                  </div>
                  <div>
                    <label className="block text-sm text-[#9299A6] mb-2">{t("contact.message")}</label>
                    <textarea rows={4} value={form.message} onChange={update("message")} className={inputClass} data-testid="contact-message" />
                    {errors.message && <p className="mt-1.5 text-xs text-[#FF1744]">{errors.message}</p>}
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    data-testid="contact-submit"
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#FF1744] text-white font-semibold px-6 py-3.5 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-60"
                  >
                    <Send size={18} />
                    {loading ? t("contact.sending") : t("contact.sendButton")}
                  </button>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
