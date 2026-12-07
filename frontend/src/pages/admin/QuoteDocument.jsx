import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getRequest } from "../../lib/adminApi";
import { hasAdminSession, endAdminSession, useAdminExitShortcut } from "../../lib/adminSession";

const eur = (v) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(v || 0);
const date = (value) => value ? new Date(value).toLocaleDateString("pt-PT") : new Date().toLocaleDateString("pt-PT");

export default function QuoteDocument() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState("");
  useAdminExitShortcut(navigate);

  useEffect(() => {
    if (!hasAdminSession()) {
      endAdminSession().then(() => navigate("/admin/login", { replace: true }));
      return;
    }
    getRequest("quotes", id).then(setQuote).catch((err) => {
      if (err.response?.status === 401) navigate("/admin/login", { replace: true });
      else setError("Não foi possível carregar o orçamento.");
    });
  }, [id, navigate]);

  if (error) return <p className="p-10">{error}</p>;
  if (!quote?.proposal) return <div className="min-h-screen bg-white" />;

  const proposal = quote.proposal;
  return (
    <main className="min-h-screen bg-[#E5E7EB] py-8 print:bg-white print:py-0" data-testid="quote-document">
      <style>{`@page { size: A4; margin: 14mm; } @media print { body { background:#fff !important; } }`}</style>
      <div className="print:hidden mx-auto mb-5 flex max-w-[210mm] justify-end gap-2 px-4">
        <button onClick={() => window.close()} className="border border-[#9CA3AF] px-4 py-2 text-sm">Fechar</button>
        <button onClick={() => window.print()} className="bg-[#FF1744] px-5 py-2 text-sm font-semibold text-white">Imprimir / Guardar PDF</button>
      </div>
      <article className="mx-auto max-w-[210mm] bg-white p-10 text-[#111827] shadow-xl print:shadow-none">
        <header className="flex items-start justify-between border-b-4 border-[#FF1744] pb-6">
          <div>
            <h1 className="text-3xl font-black tracking-[0.18em]">TEKORVA</h1>
            <p className="mt-1 text-xs tracking-[0.25em] text-[#6B7280]">TECHNOLOGY SOLUTIONS</p>
            <p className="mt-4 text-sm text-[#4B5563]">Orçamentos e assistência técnica</p>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold">ORÇAMENTO</h2>
            <p className="mt-2 text-sm">N.º {quote.id.slice(0, 8).toUpperCase()}</p>
            <p className="text-sm">Data: {date(proposal.updated_at)}</p>
            <p className="text-sm">Validade: {proposal.validity_days} dias</p>
          </div>
        </header>
        <section className="mt-8">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#6B7280]">Cliente</h3>
          <p className="font-semibold">{quote.name}</p>
          <p className="text-sm">{quote.email}</p>
          {quote.phone && <p className="text-sm">{quote.phone}</p>}
          <p className="mt-3 text-sm">{[quote.equipment, quote.brand_model].filter(Boolean).join(" · ")}</p>
        </section>
        <table className="mt-8 w-full border-collapse text-sm">
          <thead><tr className="bg-[#111827] text-white">
            <th className="p-3 text-left">Descrição</th><th className="p-3 text-right">Qtd.</th>
            <th className="p-3 text-right">Preço unitário</th><th className="p-3 text-right">Total</th>
          </tr></thead>
          <tbody>{proposal.items.map((item, index) => (
            <tr key={index} className="border-b border-[#E5E7EB]">
              <td className="p-3">{item.description}</td><td className="p-3 text-right">{item.quantity}</td>
              <td className="p-3 text-right">{eur(item.unit_price)}</td><td className="p-3 text-right">{eur(item.quantity * item.unit_price)}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className="ml-auto mt-6 w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{eur(proposal.subtotal)}</span></div>
          <div className="flex justify-between"><span>IVA ({proposal.vat_rate}%)</span><span>{eur(proposal.vat_amount)}</span></div>
          <div className="flex justify-between border-t-2 border-[#111827] pt-3 text-xl font-bold"><span>Total</span><span>{eur(proposal.total)}</span></div>
        </div>
        {proposal.notes && <section className="mt-8"><h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6B7280]">Observações e condições</h3><p className="whitespace-pre-wrap text-sm">{proposal.notes}</p></section>}
        <footer className="mt-16 border-t border-[#E5E7EB] pt-4 text-xs text-[#6B7280]">
          <p>TEKORVA — Technology Solutions</p><p>Obrigado pela confiança.</p>
        </footer>
      </article>
    </main>
  );
}
