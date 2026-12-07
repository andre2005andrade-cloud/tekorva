import React from "react";
import { CalendarDays, FileText, MessageSquare, CheckCircle2, Euro, ArrowUpRight, ArrowDownRight, Minus } from "lucide-react";

const eur = (v) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v || 0);

function monthName(label, withYear = true) {
  if (!label) return "";
  const [y, m] = label.split("-").map(Number);
  const opts = withYear ? { month: "long", year: "numeric" } : { month: "long" };
  const name = new Date(y, m - 1, 1).toLocaleDateString("pt-PT", opts);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// Change vs previous month. kind: "count" | "pct" (percentage points) | "eur"
function Delta({ current, previous, kind, prevLabel, testId }) {
  const prevText =
    previous == null ? "sem dados" : kind === "pct" ? `${previous}%` : kind === "eur" ? eur(previous) : previous;
  let diff = null;
  if (current != null && previous != null) diff = Math.round((current - previous) * 100) / 100;
  const up = diff > 0;
  const down = diff < 0;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  const color = up ? "text-[#4ADE80] bg-[#4ADE80]/10" : down ? "text-[#FF1744] bg-[#FF1744]/10" : "text-[#9299A6] bg-[#9299A6]/10";
  const sign = up ? "+" : down ? "−" : "";
  const abs = diff == null ? null : Math.abs(diff);
  const diffText =
    diff == null ? "—" : kind === "pct" ? `${sign}${abs} p.p.` : kind === "eur" ? `${sign}${eur(abs)}` : `${sign}${abs}`;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs" data-testid={testId}>
      <span className={`inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded-sm ${color}`}>
        <Icon size={12} /> {diffText}
      </span>
      <span className="text-[#9299A6]">vs. {prevLabel}: {prevText}</span>
    </p>
  );
}

function Stat({ Icon, label, value, hint, delta, testId }) {
  return (
    <div className="p-5 sm:p-6 border-[rgba(146,153,166,0.12)]" data-testid={testId}>
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#9299A6]">
        <Icon size={14} className="text-[#FF1744]" /> {label}
      </p>
      <p className="mt-3 font-head text-3xl font-bold text-white tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#9299A6]">{hint}</p>}
      {delta}
    </div>
  );
}

export function MonthSummary({ month }) {
  if (!month) {
    return <div className="mt-8 h-[176px] bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm animate-pulse" />;
  }
  const total = month.quotes + month.contacts;
  const prev = month.previous || {};
  const prevLabel = monthName(prev.label, false);
  const d = (key, kind, id) => (
    <Delta current={month[key]} previous={prev[key]} kind={kind} prevLabel={prevLabel} testId={id} />
  );
  return (
    <section className="mt-8 bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm" data-testid="admin-month-summary">
      <div className="flex items-center gap-2 px-5 sm:px-6 pt-5 text-sm text-white font-medium">
        <CalendarDays size={16} className="text-[#FF1744]" />
        Resumo de {monthName(month.label)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 [&>*]:border-t lg:[&>*:not(:first-child)]:border-l [&>*:nth-child(even)]:border-l">
        <Stat Icon={FileText} label="Pedidos de orçamento" value={month.quotes} delta={d("quotes", "count", "delta-quotes")} testId="month-quotes" />
        <Stat Icon={MessageSquare} label="Mensagens" value={month.contacts} delta={d("contacts", "count", "delta-contacts")} testId="month-contacts" />
        <Stat
          Icon={CheckCircle2}
          label="Taxa de resposta"
          value={month.answered_rate == null ? "—" : `${month.answered_rate}%`}
          hint={total ? `${month.answered} de ${total} respondidos` : "Sem pedidos este mês"}
          delta={d("answered_rate", "pct", "delta-answered-rate")}
          testId="month-answered-rate"
        />
        <Stat
          Icon={Euro}
          label="Total orçamentado"
          value={eur(month.quoted_total)}
          hint={`${month.quoted_count} ${month.quoted_count === 1 ? "orçamento com valor" : "orçamentos com valor"}`}
          delta={d("quoted_total", "eur", "delta-quoted-total")}
          testId="month-quoted-total"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[rgba(146,153,166,0.12)]">
        <Stat Icon={CheckCircle2} label="Reparações entregues" value={month.repairs_delivered ?? 0} hint="Equipamentos marcados como entregues este mês" testId="month-repairs-delivered" />
        <Stat Icon={FileText} label="Reparações pendentes" value={month.repairs_pending ?? 0} hint="Recebidas, em diagnóstico, em reparação ou prontas" testId="month-repairs-pending" />
        <Stat Icon={CalendarDays} label="Tempo médio de reparação" value={month.avg_repair_days == null ? "—" : `${month.avg_repair_days} dias`} hint="Desde a receção até à entrega, nas concluídas este mês" testId="month-repair-duration" />
      </div>
      <div className="px-5 sm:px-6 py-4 border-t border-[rgba(146,153,166,0.12)]">
        <p className="text-[11px] uppercase tracking-wider text-[#9299A6] mb-3">Distribuição por estado</p>
        <div className="flex flex-wrap gap-2">
          {[
            ["Recebido", "received"], ["Em diagnóstico", "diagnosis"], ["A aguardar peças", "waiting_parts"],
            ["Em reparação", "repairing"], ["Pronto para levantamento", "ready"], ["Entregue", "delivered"],
          ].map(([label, key]) => (
            <span key={key} className="text-xs border border-[rgba(146,153,166,0.2)] px-3 py-1.5 text-[#C9CDD4]">
              {label}: <strong className="text-white">{month.repair_counts?.[key] ?? 0}</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
