import React, { useState } from "react";
import { Sparkles, Stethoscope, PenLine, Copy, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { streamPost } from "../../lib/sse";

function AiBox({ title, Icon, text, streaming, actions, testId }) {
  return (
    <div className="mt-3 bg-[#080A0F] border border-[#FF1744]/25 rounded-sm" data-testid={testId}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[rgba(146,153,166,0.12)]">
        <p className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[#9299A6]">
          <Icon size={13} className="text-[#FF1744]" /> {title}
          {streaming && <span className="normal-case tracking-normal text-[#FF1744]">· a escrever…</span>}
        </p>
        <div className="flex items-center gap-1">{actions}</div>
      </div>
      <p className="px-4 py-3 text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-wrap">{text || "…"}</p>
    </div>
  );
}

const iconBtn =
  "inline-flex items-center gap-1.5 text-xs text-[#9299A6] hover:text-white px-2 py-1 rounded-sm transition-colors disabled:opacity-40";

/**
 * AI helpers for one request. kind: "quotes" | "contacts".
 * Pre-diagnosis is only offered for quotes.
 */
export function AiAssist({ kind, item, subject }) {
  const [diag, setDiag] = useState(item.ai_diagnosis || "");
  const [reply, setReply] = useState(item.ai_reply_draft || "");
  const [running, setRunning] = useState(null); // "diag" | "reply"
  const [replyLang, setReplyLang] = useState("pt");

  const run = async (which) => {
    setRunning(which);
    const set = which === "diag" ? setDiag : setReply;
    set("");
    try {
      const path = which === "diag" ? "/admin/ai/diagnosis" : "/admin/ai/reply";
      const body = which === "diag" ? { id: item.id } : { kind, id: item.id, lang: replyLang };
      await streamPost(path, body, set);
    } catch {
      toast.error("A IA não conseguiu responder. Tenta novamente.");
    } finally {
      setRunning(null);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(reply);
    toast.success("Rascunho copiado");
  };

  const mailto = `mailto:${item.email}?subject=${subject}&body=${encodeURIComponent(reply)}`;

  return (
    <div className="mt-5 border-t border-[rgba(146,153,166,0.12)] pt-4" data-testid={`admin-ai-${item.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#9299A6] mr-1">
          <Sparkles size={13} className="text-[#FF1744]" /> Assistente IA
        </span>
        {kind === "quotes" && (
          <button
            type="button"
            onClick={() => run("diag")}
            disabled={!!running}
            className="inline-flex items-center gap-2 text-xs font-medium border border-[rgba(146,153,166,0.3)] text-white px-3 py-1.5 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors disabled:opacity-50"
            data-testid={`admin-ai-diag-${item.id}`}
          >
            <Stethoscope size={14} /> {diag ? "Refazer pré-diagnóstico" : "Pré-diagnóstico"}
          </button>
        )}
        <div className="inline-flex items-stretch">
          <button
            type="button"
            onClick={() => run("reply")}
            disabled={!!running}
            className="inline-flex items-center gap-2 text-xs font-medium border border-[rgba(146,153,166,0.3)] text-white px-3 py-1.5 rounded-l-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors disabled:opacity-50"
            data-testid={`admin-ai-reply-${item.id}`}
          >
            <PenLine size={14} /> {reply ? "Novo rascunho de resposta" : "Rascunho de resposta"}
          </button>
          <select
            value={replyLang}
            onChange={(e) => setReplyLang(e.target.value)}
            aria-label="Idioma do rascunho"
            className="bg-[#11151D] border border-l-0 border-[rgba(146,153,166,0.3)] text-xs text-white px-2 rounded-r-sm focus:outline-none"
            data-testid={`admin-ai-reply-lang-${item.id}`}
          >
            <option value="pt">PT</option>
            <option value="en">EN</option>
          </select>
        </div>
      </div>

      {(diag || running === "diag") && (
        <AiBox
          title="Pré-diagnóstico (uso interno)"
          Icon={Stethoscope}
          text={diag}
          streaming={running === "diag"}
          testId={`admin-ai-diag-text-${item.id}`}
          actions={
            <button type="button" className={iconBtn} disabled={!!running} onClick={() => run("diag")} title="Refazer">
              <RefreshCw size={13} />
            </button>
          }
        />
      )}

      {(reply || running === "reply") && (
        <AiBox
          title="Rascunho de resposta — revê antes de enviar"
          Icon={PenLine}
          text={reply}
          streaming={running === "reply"}
          testId={`admin-ai-reply-text-${item.id}`}
          actions={
            <>
              <button type="button" className={iconBtn} disabled={!reply || !!running} onClick={copy} data-testid={`admin-ai-copy-${item.id}`}>
                <Copy size={13} /> Copiar
              </button>
              <a href={mailto} className={`${iconBtn} ${!reply || running ? "pointer-events-none opacity-40" : ""}`} data-testid={`admin-ai-mail-${item.id}`}>
                <Mail size={13} /> Abrir no email
              </a>
            </>
          }
        />
      )}
    </div>
  );
}
