import React, { useEffect, useState } from "react";
import { Mail, Phone, CheckCircle2, RotateCcw, StickyNote, Save, Euro, Printer } from "lucide-react";
import { photoUrl, saveQuoteProposal } from "../../lib/adminApi";
import { toast } from "sonner";
import { STAGES, stageIndex, stageLabel } from "./stages";
import { AiAssist } from "./AiAssist";

export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : "-";

const fmtPrice = (v) =>
  v == null ? "" : new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v);

const ref = (id) => id.slice(0, 8).toUpperCase();

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">{label}</p>
      <p className="text-sm text-white mt-0.5">{value}</p>
    </div>
  );
}

// Private notes (+ quoted price for quotes). Saves only what changed.
function NotesEditor({ item, withPrice, onSave, busy }) {
  const [notes, setNotes] = useState(item.notes || "");
  const [price, setPrice] = useState(item.quoted_price ?? "");
  useEffect(() => {
    setNotes(item.notes || "");
    setPrice(item.quoted_price ?? "");
  }, [item.notes, item.quoted_price]);

  const priceChanged = withPrice && String(price) !== String(item.quoted_price ?? "");
  const dirty = notes !== (item.notes || "") || priceChanged;
  const priceInvalid = withPrice && price !== "" && (isNaN(Number(price)) || Number(price) < 0);

  const save = () => {
    const changes = { notes };
    if (priceChanged) {
      if (price === "") changes.clear_price = true;
      else changes.quoted_price = Number(price);
    }
    onSave(item, changes);
  };

  return (
    <div className="mt-5 bg-[#080A0F] border border-[rgba(146,153,166,0.15)] rounded-sm p-4" data-testid={`admin-notes-${item.id}`}>
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#9299A6]">
        <StickyNote size={13} className="text-[#FF1744]" /> Notas internas (só visíveis no painel)
      </p>
      <div className={`mt-3 grid gap-3 ${withPrice ? "md:grid-cols-[1fr_180px]" : ""}`}>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex.: liguei ao cliente, aguarda peça..."
          className="w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] rounded-sm px-3 py-2 text-sm text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744]"
          data-testid={`admin-notes-input-${item.id}`}
        />
        {withPrice && (
          <div>
            <label className="relative block">
              <Euro size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9299A6]" />
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Valor orçamentado"
                aria-label="Valor orçamentado"
                className="w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] rounded-sm pl-8 pr-3 py-2 text-sm text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744]"
                data-testid={`admin-price-input-${item.id}`}
              />
            </label>
            {priceInvalid && <p className="mt-1 text-xs text-[#FF1744]">Valor inválido</p>}
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs text-[#9299A6]">
          {item.updated_at ? `Atualizado ${fmtDate(item.updated_at)}` : ""}
        </span>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || busy || priceInvalid}
          className="inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-sm border border-[rgba(146,153,166,0.3)] text-white hover:border-[#FF1744] hover:text-[#FF1744] transition-colors disabled:opacity-40 disabled:pointer-events-none"
          data-testid={`admin-notes-save-${item.id}`}
        >
          <Save size={14} /> Guardar
        </button>
      </div>
    </div>
  );
}


function ProposalEditor({ quote }) {
  const existing = quote.proposal || {};
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(existing.items?.length ? existing.items : [{
    description: quote.service_type || "Serviço técnico",
    quantity: 1,
    unit_price: quote.quoted_price ?? 0,
  }]);
  const [vatRate, setVatRate] = useState(existing.vat_rate ?? 23);
  const [validity, setValidity] = useState(existing.validity_days ?? 15);
  const [notes, setNotes] = useState(existing.notes || "");
  const [busy, setBusy] = useState(false);
  const subtotal = items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0);
  const vat = subtotal * Number(vatRate || 0) / 100;
  const total = subtotal + vat;
  const money = (value) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(value);
  const change = (index, key, value) => setItems((rows) => rows.map((row, i) => i === index ? { ...row, [key]: value } : row));
  const submit = async (action) => {
    if (!items.length || items.some((x) => !x.description.trim() || Number(x.quantity) <= 0 || Number(x.unit_price) < 0)) {
      toast.error("Verifica as linhas do orçamento."); return;
    }
    setBusy(true);
    try {
      await saveQuoteProposal(quote.id, {
        items: items.map((x) => ({ description: x.description.trim(), quantity: Number(x.quantity), unit_price: Number(x.unit_price) })),
        vat_rate: Number(vatRate), validity_days: Number(validity), notes, action,
      });
      toast.success(action === "send" ? "Orçamento enviado por email." : "Orçamento guardado.");
      setOpen(false);
      window.location.reload();
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Não foi possível guardar o orçamento.");
    } finally { setBusy(false); }
  };
  return (
    <div className="mt-5 border-t border-[rgba(146,153,166,0.12)] pt-4" data-testid={`admin-proposal-${quote.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">Orçamento profissional</p>
          <p className="mt-1 text-sm text-white">
            {quote.proposal ? `${quote.proposal.status === "sent" ? "Enviado" : "Rascunho"} · ${money(quote.proposal.total)}` : "Ainda não foi criado"}
          </p>
        </div>
        {quote.proposal && <a href={`/admin/orcamento/${quote.id}`} target="_blank" rel="noreferrer" className="border border-[rgba(146,153,166,0.3)] text-white text-sm px-4 py-2 hover:border-[#FF1744]">Imprimir / Guardar PDF</a>}
        <button type="button" onClick={() => setOpen((v) => !v)} className="border border-[#FF1744]/60 text-white text-sm px-4 py-2 hover:bg-[#FF1744]/10">
          {open ? "Fechar editor" : quote.proposal ? "Editar orçamento" : "Criar orçamento"}
        </button>
      </div>
      {open && (
        <div className="mt-4 rounded-sm border border-[rgba(146,153,166,0.2)] bg-[#080A0F] p-4 space-y-4">
          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={index} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_90px_130px_auto] gap-2">
                <input value={item.description} onChange={(e) => change(index, "description", e.target.value)} placeholder="Descrição do serviço ou peça" className="min-w-0 bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
                <input type="number" min="0.01" step="0.01" value={item.quantity} onChange={(e) => change(index, "quantity", e.target.value)} aria-label="Quantidade" className="bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
                <input type="number" min="0" step="0.01" value={item.unit_price} onChange={(e) => change(index, "unit_price", e.target.value)} aria-label="Preço unitário" className="bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
                <button type="button" onClick={() => setItems((rows) => rows.filter((_, i) => i !== index))} disabled={items.length === 1} className="px-3 text-[#FF1744] disabled:opacity-30" aria-label="Remover linha">✕</button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setItems((rows) => [...rows, { description: "", quantity: 1, unit_price: 0 }])} className="text-sm text-[#FF1744] hover:underline">+ Adicionar linha</button>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs text-[#9299A6]">IVA (%)
              <input type="number" min="0" max="100" step="0.1" value={vatRate} onChange={(e) => setVatRate(e.target.value)} className="mt-1 w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
            </label>
            <label className="text-xs text-[#9299A6]">Validade (dias)
              <input type="number" min="1" max="365" value={validity} onChange={(e) => setValidity(e.target.value)} className="mt-1 w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
            </label>
            <div className="text-right text-sm text-[#C9CDD4] self-end">
              <p>Subtotal: {money(subtotal)}</p><p>IVA: {money(vat)}</p><p className="font-bold text-white text-lg">Total: {money(total)}</p>
            </div>
          </div>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Observações e condições do orçamento..." className="w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] px-3 py-2 text-sm text-white" />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => submit("save")} className="border border-[rgba(146,153,166,0.3)] px-4 py-2 text-sm text-white disabled:opacity-50">Guardar rascunho</button>
            <button type="button" disabled={busy} onClick={() => submit("send")} className="bg-[#FF1744] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "A processar..." : "Enviar ao cliente"}</button>
          </div>
          <p className="text-xs text-[#9299A6]">O envio atual apresenta os detalhes do orçamento no email. A geração de PDF anexado e a aceitação online ficam para a próxima etapa.</p>
        </div>
      )}
    </div>
  );
}

function CardShell({ item, kind, title, subjectLabel, onUpdate, busy, children, badges }) {
  const answered = item.status === "answered";
  const subject = encodeURIComponent(`TEKORVA — ${subjectLabel} #${ref(item.id)}`);
  return (
    <article
      data-testid={`admin-${kind}-${item.id}`}
      className={`bg-[#11151D] border rounded-sm p-6 transition-colors ${
        answered ? "border-[rgba(146,153,166,0.12)]" : "border-[rgba(146,153,166,0.2)] border-l-2 border-l-[#FF1744]"
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-head text-lg font-semibold text-white">{title}</h2>
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-sm ${
                answered ? "bg-[#9299A6]/15 text-[#9299A6]" : "bg-[#FF1744]/15 text-[#FF1744]"
              }`}
              data-testid={`admin-${kind}-status-${item.id}`}
            >
              {answered ? "Respondido" : "Novo"}
            </span>
            {badges}
            <span className="text-xs text-[#9299A6]">#{ref(item.id)}</span>
          </div>
          <p className="text-xs text-[#9299A6] mt-1">
            Recebido {fmtDate(item.created_at)}
            {answered && ` · Respondido ${fmtDate(item.answered_at)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={`/admin/imprimir/${kind}s/${item.id}`}
            onClick={(e) => {
              // window.open (with opener) carries the per-tab admin session to the print tab
              e.preventDefault();
              window.open(`/admin/imprimir/${kind}s/${item.id}`, "_blank");
            }}
            title="Imprimir ou guardar em PDF"
            className="inline-flex items-center gap-2 border border-[rgba(146,153,166,0.3)] text-white text-sm px-4 py-2 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
            data-testid={`admin-${kind}-print-${item.id}`}
          >
            <Printer size={15} /> Imprimir
          </a>
          <a
            href={`mailto:${item.email}?subject=${subject}`}
            className="inline-flex items-center gap-2 border border-[rgba(146,153,166,0.3)] text-white text-sm px-4 py-2 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
            data-testid={`admin-${kind}-reply-${item.id}`}
          >
            <Mail size={15} /> Responder
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => onUpdate(item, { status: answered ? "new" : "answered" })}
            className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-sm transition-colors disabled:opacity-60 ${
              answered ? "border border-[rgba(146,153,166,0.3)] text-[#9299A6] hover:text-white" : "bg-[#FF1744] text-white hover:bg-[#D50032]"
            }`}
            data-testid={`admin-${kind}-toggle-${item.id}`}
          >
            {answered ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
            {answered ? "Reabrir" : "Marcar respondido"}
          </button>
        </div>
      </div>
      {children}
      <AiAssist kind={`${kind}s`} item={item} subject={subject} />
      <NotesEditor item={item} withPrice={kind === "quote"} onSave={onUpdate} busy={busy} />
    </article>
  );
}

function ContactLinks({ item }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">Contacto</p>
      <a href={`mailto:${item.email}`} className="block text-sm text-white hover:text-[#FF1744] mt-0.5 break-all">{item.email}</a>
      {item.phone && (
        <a href={`tel:${item.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-sm text-[#9299A6] hover:text-white">
          <Phone size={12} /> {item.phone}
        </a>
      )}
    </div>
  );
}

// Repair progress tracker: click a step to move the repair to that stage.
function StageTracker({ q, onUpdate, busy }) {
  const current = stageIndex(q.stage);
  const last = (q.stage_history || []).slice(-1)[0];
  return (
    <div className="mt-5 border-t border-[rgba(146,153,166,0.12)] pt-4" data-testid={`admin-stage-${q.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">
          Estado da reparação: <span className="text-white normal-case tracking-normal font-medium" data-testid={`admin-stage-label-${q.id}`}>{stageLabel(q.stage)}</span>
        </p>
        <div className="flex items-center gap-3">
          {(q.last_notice || q.pickup_notified_at) && (
            <span className="text-xs text-[#4ADE80]" data-testid={`admin-stage-notified-${q.id}`}>
              Cliente avisado por email{q.last_notice ? ` (${stageLabel(q.last_notice.stage)})` : ""} {fmtDate(q.last_notice?.at || q.pickup_notified_at)}
            </span>
          )}
          {last && <span className="text-xs text-[#9299A6]">Alterado {fmtDate(last.at)}</span>}
          {q.stage && (
            <button type="button" disabled={busy} onClick={() => onUpdate(q, { stage: "none" })} className="text-xs text-[#9299A6] hover:text-[#FF1744] underline-offset-2 hover:underline" data-testid={`admin-stage-clear-${q.id}`}>
              Limpar
            </button>
          )}
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
        {STAGES.map((st, i) => {
          const done = current >= 0 && i < current;
          const active = i === current;
          return (
            <li key={st.key}>
              <button
                type="button"
                disabled={busy || active}
                onClick={() => onUpdate(q, { stage: st.key })}
                title="O cliente recebe um email com o novo estado"
                aria-current={active ? "step" : undefined}
                className={`w-full h-full flex items-center gap-2 text-left text-xs px-2.5 py-2 rounded-sm border transition-colors ${
                  active
                    ? "border-[#FF1744] bg-[#FF1744] text-white font-semibold"
                    : done
                    ? "border-[#FF1744]/40 bg-[#FF1744]/10 text-white hover:border-[#FF1744]"
                    : "border-[rgba(146,153,166,0.2)] text-[#9299A6] hover:text-white hover:border-[rgba(146,153,166,0.5)]"
                }`}
                data-testid={`admin-stage-${q.id}-${st.key}`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${active ? "bg-white text-[#FF1744]" : done ? "bg-[#FF1744] text-white" : "border border-current"}`}>
                  {i + 1}
                </span>
                {st.label}
              </button>
            </li>
          );
        })}
      </ol>
      {q.rating && (
        <div className="mt-4 rounded-sm border border-[rgba(146,153,166,0.2)] bg-[#080A0F] p-3" data-testid={`admin-rating-${q.id}`}>
          <p className="text-xs text-[#9299A6]">
            Avaliação do cliente <span className="ml-1 text-sm font-semibold text-[#FFC107]" aria-label={`${q.rating.stars} de 5`}>{"★".repeat(q.rating.stars)}<span className="text-[#2A2F3A]">{"★".repeat(5 - q.rating.stars)}</span></span>
            <span className="ml-2">{fmtDate(q.rating.at)}</span>
          </p>
          {q.rating.comment && <p className="mt-1.5 text-sm text-[#C9CDD4] italic whitespace-pre-wrap">“{q.rating.comment}”</p>}
        </div>
      )}
    </div>
  );
}

export function QuoteCard({ q, onUpdate, onPhoto, busy }) {
  const priceBadge = q.quoted_price != null && (
    <span className="text-xs font-semibold text-white bg-[#080A0F] border border-[rgba(146,153,166,0.25)] px-2 py-0.5 rounded-sm" data-testid={`admin-quote-price-${q.id}`}>
      {fmtPrice(q.quoted_price)}
    </span>
  );
  const badges = (
    <>
      {priceBadge}
      {q.stage && (
        <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-sm border border-[#FF1744]/40 text-white" data-testid={`admin-quote-stage-badge-${q.id}`}>
          {stageLabel(q.stage)}
        </span>
      )}
      {q.rating && (
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-sm border border-[#FFC107]/40 text-[#FFC107]" data-testid={`admin-quote-rating-badge-${q.id}`}>
          ★ {q.rating.stars}/5
        </span>
      )}
    </>
  );
  return (
    <CardShell item={q} kind="quote" title={q.name} subjectLabel="Orçamento" onUpdate={onUpdate} busy={busy} badges={badges}>
      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Detail label="Serviço" value={q.service_type} />
        <Detail label="Equipamento" value={q.equipment} />
        <Detail label="Marca e modelo" value={q.brand_model} />
        <ContactLinks item={q} />
      </div>
      <p className="mt-5 text-sm text-[#C9CDD4] leading-relaxed whitespace-pre-wrap border-t border-[rgba(146,153,166,0.12)] pt-4">
        {q.description}
      </p>
      {q.photos?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-3" data-testid={`admin-quote-photos-${q.id}`}>
          {q.photos.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onPhoto(q, i)}
              className="relative h-20 w-20 overflow-hidden rounded-sm border border-[rgba(146,153,166,0.2)] hover:border-[#FF1744] transition-colors"
              aria-label={`Ver fotografia ${p.filename}`}
              data-testid={`admin-quote-photo-${q.id}-${i}`}
            >
              <img src={photoUrl(q.id, i)} alt={p.filename} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <StageTracker q={q} onUpdate={onUpdate} busy={busy} />
      <ProposalEditor quote={q} />
    </CardShell>
  );
}

export function ContactCard({ c, onUpdate, busy }) {
  return (
    <CardShell item={c} kind="contact" title={c.name} subjectLabel="Contacto" onUpdate={onUpdate} busy={busy}>
      <div className="mt-5">
        <ContactLinks item={c} />
      </div>
      <p className="mt-5 text-sm text-[#C9CDD4] leading-relaxed whitespace-pre-wrap border-t border-[rgba(146,153,166,0.12)] pt-4">
        {c.message}
      </p>
    </CardShell>
  );
}
