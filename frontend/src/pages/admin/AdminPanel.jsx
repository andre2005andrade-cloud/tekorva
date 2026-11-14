import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Mail, Phone, CheckCircle2, RotateCcw, Image as ImageIcon, Inbox } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "../../components/Logo";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { adminLogout, adminMe, listQuotes, setQuoteStatus, photoUrl } from "../../lib/adminApi";

const TABS = [
  { key: "new", label: "Por responder" },
  { key: "answered", label: "Respondidos" },
  { key: "all", label: "Todos" },
];

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : "-";

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">{label}</p>
      <p className="text-sm text-white mt-0.5">{value}</p>
    </div>
  );
}

function QuoteCard({ q, onToggle, onPhoto, busy }) {
  const answered = q.status === "answered";
  return (
    <article
      data-testid={`admin-quote-${q.id}`}
      className={`bg-[#11151D] border rounded-sm p-6 transition-colors ${
        answered ? "border-[rgba(146,153,166,0.12)] opacity-75" : "border-[rgba(146,153,166,0.2)] border-l-2 border-l-[#FF1744]"
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="font-head text-lg font-semibold text-white">{q.name}</h2>
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-sm ${
                answered ? "bg-[#9299A6]/15 text-[#9299A6]" : "bg-[#FF1744]/15 text-[#FF1744]"
              }`}
              data-testid={`admin-quote-status-${q.id}`}
            >
              {answered ? "Respondido" : "Novo"}
            </span>
            <span className="text-xs text-[#9299A6]">#{q.id.slice(0, 8).toUpperCase()}</span>
          </div>
          <p className="text-xs text-[#9299A6] mt-1">
            Recebido {fmtDate(q.created_at)}
            {answered && ` · Respondido ${fmtDate(q.answered_at)}`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`mailto:${q.email}?subject=${encodeURIComponent(`TEKORVA — Orçamento #${q.id.slice(0, 8).toUpperCase()}`)}`}
            className="inline-flex items-center gap-2 border border-[rgba(146,153,166,0.3)] text-white text-sm px-4 py-2 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
            data-testid={`admin-quote-reply-${q.id}`}
          >
            <Mail size={15} /> Responder
          </a>
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggle(q)}
            className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-sm transition-colors disabled:opacity-60 ${
              answered ? "border border-[rgba(146,153,166,0.3)] text-[#9299A6] hover:text-white" : "bg-[#FF1744] text-white hover:bg-[#D50032]"
            }`}
            data-testid={`admin-quote-toggle-${q.id}`}
          >
            {answered ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
            {answered ? "Reabrir" : "Marcar respondido"}
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Detail label="Serviço" value={q.service_type} />
        <Detail label="Equipamento" value={q.equipment} />
        <Detail label="Marca e modelo" value={q.brand_model} />
        <div>
          <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">Contacto</p>
          <a href={`mailto:${q.email}`} className="block text-sm text-white hover:text-[#FF1744] mt-0.5 break-all">{q.email}</a>
          {q.phone && (
            <a href={`tel:${q.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 text-sm text-[#9299A6] hover:text-white">
              <Phone size={12} /> {q.phone}
            </a>
          )}
        </div>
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
              className="group relative h-20 w-20 overflow-hidden rounded-sm border border-[rgba(146,153,166,0.2)] hover:border-[#FF1744] transition-colors"
              aria-label={`Ver fotografia ${p.filename}`}
              data-testid={`admin-quote-photo-${q.id}-${i}`}
            >
              <img src={photoUrl(q.id, i)} alt={p.filename} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default function AdminPanel() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);
  const [tab, setTab] = useState("new");
  const [data, setData] = useState({ items: [], counts: { new: 0, answered: 0, all: 0 } });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    document.title = "Pedidos de orçamento — TEKORVA";
    adminMe().then(setAdmin).catch(() => navigate("/admin/login", { replace: true }));
  }, [navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await listQuotes(tab));
    } catch (err) {
      if (err.response?.status === 401) navigate("/admin/login", { replace: true });
      else toast.error("Não foi possível carregar os pedidos.");
    } finally {
      setLoading(false);
    }
  }, [tab, navigate]);

  useEffect(() => {
    if (admin) load();
  }, [admin, load]);

  const toggle = async (q) => {
    const next = q.status === "answered" ? "new" : "answered";
    setBusyId(q.id);
    try {
      await setQuoteStatus(q.id, next);
      toast.success(next === "answered" ? "Pedido marcado como respondido" : "Pedido reaberto");
      await load();
    } catch {
      toast.error("Não foi possível atualizar o pedido.");
    } finally {
      setBusyId(null);
    }
  };

  const logout = async () => {
    await adminLogout().catch(() => {});
    navigate("/admin/login", { replace: true });
  };

  if (!admin) return <div className="min-h-screen bg-[#080A0F]" />;

  return (
    <div className="min-h-screen bg-[#080A0F]" data-testid="admin-panel">
      <header className="sticky top-0 z-40 bg-[#080A0F]/95 backdrop-blur-md border-b border-[rgba(146,153,166,0.15)]">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 h-[68px] flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-sm text-[#9299A6]">{admin.email}</span>
            <button
              onClick={logout}
              className="inline-flex items-center gap-2 text-sm text-[#9299A6] hover:text-[#FF1744] transition-colors"
              data-testid="admin-logout"
            >
              <LogOut size={16} /> Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF1744]">Área reservada</p>
        <h1 className="mt-3 font-head text-3xl md:text-4xl font-bold tracking-tight text-white">Pedidos de orçamento</h1>

        <div className="mt-8 flex gap-1 overflow-x-auto border-b border-[rgba(146,153,166,0.15)]" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`relative whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors ${
                tab === t.key ? "text-white" : "text-[#9299A6] hover:text-white"
              }`}
              data-testid={`admin-tab-${t.key}`}
            >
              {t.label}
              <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-sm ${tab === t.key ? "bg-[#FF1744] text-white" : "bg-[#11151D] text-[#9299A6]"}`}>
                {data.counts[t.key] ?? 0}
              </span>
              {tab === t.key && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[#FF1744]" />}
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-4">
          {loading ? (
            <p className="text-[#9299A6] text-sm" data-testid="admin-loading">A carregar...</p>
          ) : data.items.length === 0 ? (
            <div className="text-center py-20 border border-dashed border-[rgba(146,153,166,0.2)] rounded-sm" data-testid="admin-empty">
              <Inbox size={36} className="mx-auto text-[#9299A6]" strokeWidth={1.5} />
              <p className="mt-4 text-[#9299A6]">Sem pedidos nesta lista.</p>
            </div>
          ) : (
            data.items.map((q) => (
              <QuoteCard key={q.id} q={q} busy={busyId === q.id} onToggle={toggle} onPhoto={(qq, i) => setPhoto({ q: qq, i })} />
            ))
          )}
        </div>
      </main>

      <Dialog open={!!photo} onOpenChange={(o) => !o && setPhoto(null)}>
        <DialogContent className="max-w-4xl bg-[#11151D] border-[rgba(146,153,166,0.2)] text-white rounded-sm" data-testid="admin-photo-dialog">
          {photo && (
            <>
              <DialogTitle className="font-head flex items-center gap-2 text-base">
                <ImageIcon size={16} className="text-[#FF1744]" />
                {photo.q.photos[photo.i]?.filename}
              </DialogTitle>
              <DialogDescription className="text-[#9299A6] text-xs">
                {photo.q.name} · #{photo.q.id.slice(0, 8).toUpperCase()}
              </DialogDescription>
              <img src={photoUrl(photo.q.id, photo.i)} alt={photo.q.photos[photo.i]?.filename} className="max-h-[70vh] w-full object-contain rounded-sm bg-black" />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
