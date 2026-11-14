import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Printer, X } from "lucide-react";
import { getRequest, photoUrl } from "../../lib/adminApi";
import { getConfig } from "../../lib/api";
import { hasAdminSession, endAdminSession, useAdminExitShortcut } from "../../lib/adminSession";
import { stageLabel } from "./stages";

const KINDS = {
  quotes: { title: "Pedido de Orçamento / Reparação", short: "Orçamento" },
  contacts: { title: "Mensagem de Contacto", short: "Contacto" },
};

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString("pt-PT", { dateStyle: "long", timeStyle: "short" }) : "—";
const eur = (v) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v);

function Field({ label, value, wide }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <p className="text-[10px] uppercase tracking-[0.15em] text-[#6B7280]">{label}</p>
      <p className="mt-1 text-[13px] text-[#111827] whitespace-pre-wrap break-words">{value || "—"}</p>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-7 break-inside-avoid">
      <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#111827] border-b border-[#E5E7EB] pb-2">
        <span className="h-3 w-1 bg-[#FF1744]" /> {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SignatureLine({ label }) {
  return (
    <div>
      <div className="h-12 border-b border-[#9CA3AF]" />
      <p className="mt-2 text-[11px] text-[#6B7280]">{label}</p>
    </div>
  );
}

export default function PrintRequest() {
  const { kind, id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState("");
  const [withNotes, setWithNotes] = useState(false);
  useAdminExitShortcut(navigate);
  const meta = KINDS[kind];

  useEffect(() => {
    if (!meta) return;
    if (!hasAdminSession()) {
      endAdminSession().then(() => navigate("/admin/login", { replace: true }));
      return;
    }
    getRequest(kind, id)
      .then((data) => {
        setItem(data);
        document.title = `TEKORVA — ${meta.short} #${data.id.slice(0, 8).toUpperCase()}`;
      })
      .catch((err) => {
        if (err.response?.status === 401) navigate("/admin/login", { replace: true });
        else setError("Pedido não encontrado.");
      });
    getConfig().then(setConfig).catch(() => {});
  }, [kind, id, meta, navigate]);

  if (!meta || error) return <p className="p-10 text-white" data-testid="print-error">{error || "Documento inválido."}</p>;
  if (!item) return <div className="min-h-screen bg-[#E5E7EB]" />;

  const isQuote = kind === "quotes";
  const ref = item.id.slice(0, 8).toUpperCase();
  const answered = item.status === "answered";

  return (
    <div className="min-h-screen bg-[#E5E7EB] print:bg-white py-8 print:py-0" data-testid="print-page">
      <style>{`@page { size: A4; margin: 12mm; } @media print { body { background: #fff !important; } }`}</style>

      {/* toolbar (screen only) */}
      <div className="print:hidden mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4">
        <label className="flex items-center gap-2 text-sm text-[#374151] cursor-pointer">
          <input type="checkbox" checked={withNotes} onChange={(e) => setWithNotes(e.target.checked)} className="h-4 w-4 accent-[#FF1744]" data-testid="print-include-notes" />
          Incluir notas internas
        </label>
        <div className="flex gap-2">
          <button onClick={() => window.close()} className="inline-flex items-center gap-2 border border-[#9CA3AF] text-[#374151] text-sm px-4 py-2 rounded-sm hover:bg-white" data-testid="print-close">
            <X size={16} /> Fechar
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 bg-[#FF1744] text-white text-sm font-semibold px-5 py-2 rounded-sm hover:bg-[#D50032]" data-testid="print-button">
            <Printer size={16} /> Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      {/* A4 document */}
      <article className="mx-auto max-w-[210mm] bg-white shadow-xl print:shadow-none font-sans [print-color-adjust:exact] [-webkit-print-color-adjust:exact]" data-testid="print-document">
        <header className="flex items-center justify-between gap-6 bg-[#080A0F] px-8 py-6">
          <div className="flex items-center gap-4">
            <img src="/brand/tekorva-mark.png" alt="" className="h-9 w-auto" />
            <span className="h-8 w-px bg-[#FF1744]" />
            <div>
              <img src="/brand/tekorva-wordmark.png" alt="TEKORVA" className="h-4 w-auto" />
              <p className="mt-1.5 text-[9px] uppercase tracking-[0.3em] text-[#9299A6]">Technology Solutions</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#9299A6]">Referência</p>
            <p className="font-head text-xl font-bold text-white" data-testid="print-ref">#{ref}</p>
          </div>
        </header>

        <div className="px-8 pb-8">
          <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
            <h1 className="font-head text-2xl font-bold text-[#111827]" data-testid="print-title">{meta.title}</h1>
            <span className={`text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-sm ${answered ? "bg-[#F3F4F6] text-[#4B5563]" : "bg-[#FF1744]/10 text-[#D50032]"}`}>
              {answered ? "Respondido" : "Por responder"}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#6B7280]">
            Recebido em {fmtDate(item.created_at)}
            {answered && ` · Respondido em ${fmtDate(item.answered_at)}`}
          </p>

          <Section title="Cliente">
            <div className="grid grid-cols-3 gap-5">
              <Field label="Nome" value={item.name} />
              <Field label="Email" value={item.email} />
              <Field label="Telefone" value={item.phone} />
            </div>
          </Section>

          {isQuote ? (
            <Section title="Pedido">
              <div className="grid grid-cols-3 gap-5">
                <Field label="Tipo de serviço" value={item.service_type} />
                <Field label="Equipamento" value={item.equipment} />
                <Field label="Marca e modelo" value={item.brand_model} />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-5">
                <Field label="Estado da reparação" value={stageLabel(item.stage)} />
              </div>
              <div className="mt-5 grid grid-cols-2">
                <Field label="Descrição do problema ou pedido" value={item.description} wide />
              </div>
            </Section>
          ) : (
            <Section title="Mensagem">
              <p className="text-[13px] text-[#111827] whitespace-pre-wrap">{item.message}</p>
            </Section>
          )}

          {isQuote && item.photos?.length > 0 && (
            <Section title={`Fotografias (${item.photos.length})`}>
              <div className="grid grid-cols-3 gap-3">
                {item.photos.map((p, i) => (
                  <img key={i} src={photoUrl(item.id, i)} alt={p.filename} className="h-36 w-full object-cover rounded-sm border border-[#E5E7EB]" />
                ))}
              </div>
            </Section>
          )}

          {isQuote && (
            <Section title="Orçamento">
              <div className="flex items-center justify-between rounded-sm border border-[#E5E7EB] px-5 py-4">
                <span className="text-sm text-[#374151]">Valor orçamentado</span>
                <span className="font-head text-2xl font-bold text-[#111827]" data-testid="print-price">
                  {item.quoted_price != null ? eur(item.quoted_price) : "A definir"}
                </span>
              </div>
            </Section>
          )}

          {withNotes && item.notes && (
            <Section title="Notas internas">
              <p className="text-[13px] text-[#111827] whitespace-pre-wrap" data-testid="print-notes">{item.notes}</p>
            </Section>
          )}

          {isQuote && (
            <section className="mt-12 grid grid-cols-3 gap-8 break-inside-avoid">
              <SignatureLine label="Data de entrega do equipamento" />
              <SignatureLine label="Assinatura do cliente" />
              <SignatureLine label="TEKORVA" />
            </section>
          )}

          <footer className="mt-10 border-t border-[#E5E7EB] pt-4 text-[10px] text-[#6B7280] flex flex-wrap justify-between gap-2">
            <span>TEKORVA — Technology Solutions</span>
            <span>{[config?.email, config?.phone, config?.location].filter(Boolean).join(" · ")}</span>
          </footer>
        </div>
      </article>
    </div>
  );
}
