import React, { useCallback, useEffect, useState } from "react";
import { Bot, Sparkles, Trash2, MessagesSquare, User } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../lib/api";
import { streamPost } from "../../lib/sse";
import { fmtDate } from "./RequestCards";

const adminGet = (path) => api.get(path, { withCredentials: true }).then((r) => r.data);

function Transcript({ sid, onDeleted }) {
  const [messages, setMessages] = useState(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    setMessages(null);
    setConfirm(false);
    adminGet(`/admin/ai/chats/${sid}`).then((d) => setMessages(d.messages)).catch(() => setMessages([]));
  }, [sid]);

  const remove = async () => {
    if (!confirm) return setConfirm(true);
    await api.delete(`/admin/ai/chats/${sid}`, { withCredentials: true });
    toast.success("Conversa apagada");
    onDeleted();
  };

  return (
    <div className="bg-[#11151D] border border-[rgba(146,153,166,0.15)] rounded-sm flex flex-col max-h-[70vh]" data-testid="chat-transcript">
      <div className="flex items-center justify-between gap-2 px-5 py-3 border-b border-[rgba(146,153,166,0.12)]">
        <p className="text-xs text-[#9299A6]">Conversa #{sid.slice(0, 8).toUpperCase()}</p>
        <button
          type="button"
          onClick={remove}
          className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-sm transition-colors ${confirm ? "bg-[#FF1744] text-white" : "text-[#9299A6] hover:text-[#FF1744]"}`}
          data-testid="chat-delete"
        >
          <Trash2 size={13} /> {confirm ? "Confirmar apagar" : "Apagar"}
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-3">
        {messages === null ? (
          <p className="text-sm text-[#9299A6]">A carregar...</p>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "" : "pl-6"}`}>
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm ${m.role === "user" ? "bg-[#FF1744]/15 text-[#FF1744]" : "bg-[#9299A6]/15 text-[#9299A6]"}`}>
                {m.role === "user" ? <User size={13} /> : <Bot size={13} />}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-[#9299A6]">{m.role === "user" ? "Visitante" : "Assistente"} · {fmtDate(m.created_at)}</p>
                <p className={`mt-0.5 text-sm whitespace-pre-wrap break-words ${m.role === "user" ? "text-white" : "text-[#C9CDD4]"}`}>{m.content}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ChatInbox({ refreshKey = 0 }) {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [insights, setInsights] = useState("");
  const [analysing, setAnalysing] = useState(false);

  const load = useCallback(() => {
    adminGet("/admin/ai/chats").then(setData).catch(() => toast.error("Não foi possível carregar as conversas."));
  }, []);
  useEffect(load, [load, refreshKey]);

  const analyse = async () => {
    setAnalysing(true);
    setInsights("");
    try {
      await streamPost("/admin/ai/chats/insights", {}, setInsights);
    } catch {
      toast.error("A IA não conseguiu analisar as conversas.");
    } finally {
      setAnalysing(false);
    }
  };

  if (!data) return <p className="mt-8 text-sm text-[#9299A6]">A carregar...</p>;

  return (
    <div className="mt-8" data-testid="chat-inbox">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex gap-6">
          <div data-testid="chat-stat-conversations">
            <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">Conversas</p>
            <p className="font-head text-2xl font-bold text-white">{data.stats.conversations}</p>
          </div>
          <div data-testid="chat-stat-questions">
            <p className="text-[11px] uppercase tracking-wider text-[#9299A6]">Perguntas (30 dias)</p>
            <p className="font-head text-2xl font-bold text-white">{data.stats.questions_30d}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={analyse}
          disabled={analysing}
          className="inline-flex items-center justify-center gap-2 border border-[#FF1744]/50 text-white text-sm font-medium px-4 py-2.5 rounded-sm hover:bg-[#FF1744] transition-colors disabled:opacity-60"
          data-testid="chat-insights-button"
        >
          <Sparkles size={16} /> {analysing ? "A analisar..." : "O que perguntam mais? (IA)"}
        </button>
      </div>

      {(insights || analysing) && (
        <div className="mt-5 bg-[#080A0F] border border-[#FF1744]/25 rounded-sm p-5" data-testid="chat-insights">
          <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#9299A6]">
            <Sparkles size={13} className="text-[#FF1744]" /> Temas mais perguntados — últimos 30 dias
          </p>
          <p className="mt-3 text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-wrap">{insights || "…"}</p>
        </div>
      )}

      {data.items.length === 0 ? (
        <div className="mt-6 text-center py-20 border border-dashed border-[rgba(146,153,166,0.2)] rounded-sm" data-testid="chat-empty">
          <MessagesSquare size={36} className="mx-auto text-[#9299A6]" strokeWidth={1.5} />
          <p className="mt-4 text-[#9299A6]">Ainda não há conversas no chat do site.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4 items-start">
          <ul className="space-y-2" data-testid="chat-list">
            {data.items.map((c) => (
              <li key={c.session_id}>
                <button
                  type="button"
                  onClick={() => setSelected(c.session_id)}
                  className={`w-full text-left bg-[#11151D] border rounded-sm px-4 py-3 transition-colors ${
                    selected === c.session_id ? "border-[#FF1744]" : "border-[rgba(146,153,166,0.15)] hover:border-[rgba(146,153,166,0.4)]"
                  }`}
                  data-testid={`chat-item-${c.session_id}`}
                >
                  <p className="text-sm text-white line-clamp-2">{c.first_question || "(sem pergunta)"}</p>
                  <p className="mt-1.5 text-xs text-[#9299A6]">
                    {c.questions} {c.questions === 1 ? "pergunta" : "perguntas"} · {c.lang.toUpperCase()} · {fmtDate(c.last_at)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
          <div className="lg:sticky lg:top-24">
            {selected ? (
              <Transcript
                sid={selected}
                onDeleted={() => {
                  setSelected(null);
                  load();
                }}
              />
            ) : (
              <p className="hidden lg:block text-sm text-[#9299A6] border border-dashed border-[rgba(146,153,166,0.2)] rounded-sm p-8 text-center">
                Escolhe uma conversa para ver as mensagens.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
