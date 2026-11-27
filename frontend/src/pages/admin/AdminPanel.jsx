import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Image as ImageIcon, Inbox, FileText, MessageSquare, Search, X, KeyRound, Download, RefreshCw, Bot } from "lucide-react";
import { ChatInbox } from "./ChatInbox";
import { MonthSummary } from "./MonthSummary";
import { useRequestAlerts } from "../../lib/useRequestAlerts";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { toast } from "sonner";
import { Logo } from "../../components/Logo";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { adminMe, listRequests, updateRequest, photoUrl, quotesExportUrl } from "../../lib/adminApi";
import { hasAdminSession, endAdminSession, useAdminExitShortcut } from "../../lib/adminSession";
import { STAGES, stageLabel } from "./stages";
import { QuoteCard, ContactCard } from "./RequestCards";

const SECTIONS = [
  { key: "quotes", label: "Pedidos de orçamento", Icon: FileText },
  { key: "contacts", label: "Mensagens de contacto", Icon: MessageSquare },
  { key: "chats", label: "Conversas do chat", Icon: Bot },
];

const TABS = [
  { key: "new", label: "Por responder" },
  { key: "answered", label: "Respondidos" },
  { key: "all", label: "Todos" },
];

export default function AdminPanel() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);
  const [section, setSection] = useState("quotes");
  const [tab, setTab] = useState("new");
  const [sectionCounts, setSectionCounts] = useState({ quotes: 0, contacts: 0 });
  const [data, setData] = useState({ items: [], counts: { new: 0, answered: 0, all: 0 } });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [pwOpen, setPwOpen] = useState(false);
  const [month, setMonth] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncedAt, setSyncedAt] = useState(null);
  const [stageFilter, setStageFilter] = useState("all");
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const id = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    // New tab / tab was closed since login -> force a fresh login.
    if (!hasAdminSession()) {
      endAdminSession().then(() => navigate("/admin/login", { replace: true }));
      return;
    }
    adminMe().then(setAdmin).catch(() => navigate("/admin/login", { replace: true }));
  }, [navigate]);

  // Shift+F10 closes the back-office: logs out and returns to the public site.
  useAdminExitShortcut(navigate);

  const load = useCallback(async () => {
    if (section === "chats") return;
    setLoading(true);
    try {
      const [current, other] = await Promise.all([
        listRequests(section, tab, search, section === "quotes" ? stageFilter : undefined),
        listRequests(section === "quotes" ? "contacts" : "quotes", "new"),
      ]);
      setData(current);
      setSectionCounts({ [section]: current.counts.new, [section === "quotes" ? "contacts" : "quotes"]: other.counts.new });
    } catch (err) {
      if (err.response?.status === 401) navigate("/admin/login", { replace: true });
      else toast.error("Não foi possível carregar os pedidos.");
    } finally {
      setLoading(false);
    }
  }, [section, tab, search, stageFilter, navigate]);

  useEffect(() => {
    if (admin) load();
  }, [admin, load]);

  const alerts = useRequestAlerts({
    enabled: !!admin,
    baseTitle: "Área reservada — TEKORVA",
    onNew: load,
    onSummary: (s) => {
      setMonth(s.month);
      setSyncedAt(new Date());
    },
  });

  const sync = async () => {
    setSyncing(true);
    try {
      setSyncTick((n) => n + 1);
      await Promise.all([load(), alerts.refresh()]);
      toast.success("Informação sincronizada");
    } finally {
      setSyncing(false);
    }
  };

  const update = async (item, changes) => {
    setBusyId(item.id);
    try {
      const saved = await updateRequest(section, item.id, changes);
      if (saved.pickup_notified === true) toast.success(`${item.name} foi avisado por email de que o equipamento está pronto`);
      if (saved.pickup_notified === false) toast.error("Não foi possível enviar o aviso de levantamento por email.");
      if (changes.status) toast.success(changes.status === "answered" ? "Marcado como respondido" : "Reaberto");
      else if (changes.stage) toast.success(changes.stage === "none" ? "Estado da reparação removido" : `Estado: ${stageLabel(changes.stage)}`);
      else toast.success("Notas guardadas");
      await load();
      alerts.refresh();
    } catch {
      toast.error("Não foi possível guardar as alterações.");
    } finally {
      setBusyId(null);
    }
  };

  const logout = async () => {
    await endAdminSession();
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
              onClick={() => setPwOpen(true)}
              className="inline-flex items-center gap-2 text-sm text-[#9299A6] hover:text-white transition-colors"
              data-testid="admin-change-password"
            >
              <KeyRound size={16} /> <span className="hidden sm:inline">Palavra-passe</span>
            </button>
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
        <div className="mt-3 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <h1 className="font-head text-3xl md:text-4xl font-bold tracking-tight text-white">
            {SECTIONS.find((x) => x.key === section).label}
          </h1>
          <div className="flex items-center gap-3">
            {syncedAt && (
              <span className="text-xs text-[#9299A6]" data-testid="admin-synced-at">
                Sincronizado às {syncedAt.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            )}
            <button
              type="button"
              onClick={sync}
              disabled={syncing}
              className="inline-flex items-center gap-2 bg-[#FF1744] text-white text-sm font-semibold px-4 py-2.5 rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-70"
              data-testid="admin-sync"
            >
              <RefreshCw size={16} className={syncing ? "animate-spin" : ""} />
              {syncing ? "A sincronizar..." : "Sincronizar"}
            </button>
          </div>
        </div>

        <MonthSummary month={month} />

        <div className="mt-6 inline-flex flex-wrap gap-2" data-testid="admin-sections">
          {SECTIONS.map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSection(key);
                setTab("new");
                setQuery("");
                setSearch("");
                setStageFilter("all");
              }}
              className={`inline-flex items-center gap-2 text-sm font-medium px-4 py-2.5 rounded-sm border transition-colors ${
                section === key
                  ? "border-[#FF1744] bg-[#FF1744]/10 text-white"
                  : "border-[rgba(146,153,166,0.25)] text-[#9299A6] hover:text-white"
              }`}
              data-testid={`admin-section-${key}`}
            >
              <Icon size={16} className={section === key ? "text-[#FF1744]" : ""} />
              {label}
              {sectionCounts[key] > 0 && (
                <span className="text-[11px] font-semibold bg-[#FF1744] text-white px-1.5 py-0.5 rounded-sm">{sectionCounts[key]}</span>
              )}
            </button>
          ))}
        </div>

        {section === "chats" ? (
          <ChatInbox refreshKey={syncTick} />
        ) : (
        <>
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

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <label className="relative flex-1 max-w-xl">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9299A6]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={section === "quotes" ? "Pesquisar por nome, email, telefone ou serviço..." : "Pesquisar por nome, email, telefone ou mensagem..."}
              aria-label="Pesquisar"
              className="w-full bg-[#11151D] border border-[rgba(146,153,166,0.25)] rounded-sm pl-10 pr-10 py-2.5 text-sm text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744] transition-colors [&::-webkit-search-cancel-button]:hidden"
              data-testid="admin-search"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Limpar pesquisa" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9299A6] hover:text-white" data-testid="admin-search-clear">
                <X size={16} />
              </button>
            )}
          </label>
          {section === "quotes" && (
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              aria-label="Filtrar por estado da reparação"
              className="bg-[#11151D] border border-[rgba(146,153,166,0.25)] rounded-sm px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF1744]"
              data-testid="admin-stage-filter"
            >
              <option value="all">Todos os estados</option>
              <option value="none">Sem estado de reparação</option>
              {STAGES.map((st) => (
                <option key={st.key} value={st.key}>{st.label}</option>
              ))}
            </select>
          )}
          {section === "quotes" && (
            <a
              href={quotesExportUrl}
              download
              className="sm:ml-auto inline-flex items-center justify-center gap-2 border border-[rgba(146,153,166,0.3)] text-white text-sm font-medium px-4 py-2.5 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors"
              data-testid="admin-export-quotes"
            >
              <Download size={16} /> Exportar Excel
            </a>
          )}
          {search && !loading && (
            <p className="text-sm text-[#9299A6]" data-testid="admin-search-results">
              {data.items.length} {data.items.length === 1 ? "resultado" : "resultados"} para “{search}”
            </p>
          )}
        </div>

        <div className="mt-6 space-y-4">
          {loading ? (
            <p className="text-[#9299A6] text-sm" data-testid="admin-loading">A carregar...</p>
          ) : data.items.length === 0 ? (
            <div className="text-center py-20 border border-dashed border-[rgba(146,153,166,0.2)] rounded-sm" data-testid="admin-empty">
              <Inbox size={36} className="mx-auto text-[#9299A6]" strokeWidth={1.5} />
              <p className="mt-4 text-[#9299A6]">{search ? "Nenhum resultado encontrado." : "Sem pedidos nesta lista."}</p>
            </div>
          ) : (
            data.items.map((item) =>
              section === "quotes" ? (
                <QuoteCard key={item.id} q={item} busy={busyId === item.id} onUpdate={update} onPhoto={(qq, i) => setPhoto({ q: qq, i })} />
              ) : (
                <ContactCard key={item.id} c={item} busy={busyId === item.id} onUpdate={update} />
              )
            )
          )}
        </div>
        </>
        )}
      </main>

      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />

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
