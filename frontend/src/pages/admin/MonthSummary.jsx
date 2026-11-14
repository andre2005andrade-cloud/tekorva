import React from "react";
import { CalendarDays, FileText, MessageSquare, CheckCircle2, Euro } from "lucide-react";

const eur = (v) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v || 0);

function monthName(label) {
  if (!label) return "";
  const [y, m] = label.split("-").map(Number);
  const name = new Date(y, m - 1, 1).toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function Stat({ Icon, label, value, hint, testId }) {
  return (
    <div className="p-5 sm:p-6 border-[rgba(146,153,166,0.12)]" data-testid={testId}>
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#9299A6]">
        <Icon size={14} className="text-[#FF1744]" /> {label}
      </p>
      <p className="mt-3 font-head text-3xl font-bold text-white tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-[#9299A6]">{hint}</p>}
    </div>
  );
}

export function MonthSummary({ month }) {
  if (!month) {
    return <div className="mt-8 h-[146px] bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm animate-pulse" />;
  }
  const total = month.quotes + month.contacts;
  return (
    <section className="mt-8 bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm" data-testid="admin-month-summary">
      <div className="flex items-center gap-2 px-5 sm:px-6 pt-5 text-sm text-white font-medium">
        <CalendarDays size={16} className="text-[#FF1744]" />
        Resumo de {monthName(month.label)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 [&>*]:border-t lg:[&>*:not(:first-child)]:border-l [&>*:nth-child(even)]:border-l">
        <Stat Icon={FileText} label="Pedidos de orçamento" value={month.quotes} testId="month-quotes" />
        <Stat Icon={MessageSquare} label="Mensagens" value={month.contacts} testId="month-contacts" />
        <Stat
          Icon={CheckCircle2}
          label="Taxa de resposta"
          value={month.answered_rate == null ? "—" : `${month.answered_rate}%`}
          hint={total ? `${month.answered} de ${total} respondidos` : "Sem pedidos este mês"}
          testId="month-answered-rate"
        />
        <Stat
          Icon={Euro}
          label="Total orçamentado"
          value={eur(month.quoted_total)}
          hint={`${month.quoted_count} ${month.quoted_count === 1 ? "orçamento com valor" : "orçamentos com valor"}`}
          testId="month-quoted-total"
        />
      </div>
    </section>
  );
}
