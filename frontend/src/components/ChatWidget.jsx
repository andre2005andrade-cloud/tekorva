import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, X, Send, RotateCcw } from "lucide-react";
import { useI18n } from "../i18n/LanguageContext";
import { streamPost } from "../lib/sse";
import { api } from "../lib/api";
import { LogoMark } from "./Logo";

const SID_KEY = "tekorva_chat_session";

function getSessionId() {
  let sid = localStorage.getItem(SID_KEY);
  if (!sid) {
    sid = crypto.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(SID_KEY, sid);
  }
  return sid;
}

// Turns https links and internal /pt|/en paths into clickable links.
function RichText({ text }) {
  const parts = text.split(/(https?:\/\/[^\s)]+|\/(?:pt|en)\/[a-z/-]+)/g);
  return parts.map((p, i) => {
    if (/^https?:\/\//.test(p)) {
      const clean = p.replace(/[.,;]+$/, "");
      return (
        <a key={i} href={clean} target="_blank" rel="noopener noreferrer" className="underline text-[#FF1744] break-all">
          {clean.includes("wa.me") ? "WhatsApp" : clean}
        </a>
      );
    }
    if (/^\/(pt|en)\//.test(p)) {
      const clean = p.replace(/[.,;]+$/, "");
      return <Link key={i} to={clean} className="underline text-[#FF1744]">{clean}</Link>;
    }
    return <React.Fragment key={i}>{p}</React.Fragment>;
  });
}

function Bubble({ role, children, testId }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`} data-testid={testId}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed px-3.5 py-2.5 rounded-sm ${
          mine ? "bg-[#FF1744] text-white" : "bg-[#080A0F] border border-[rgba(146,153,166,0.18)] text-[#E5E7EB]"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function ChatWidget() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open || loaded) return;
    api.get(`/chat/${getSessionId()}`).then(({ data }) => setMessages(data.messages || [])).catch(() => {}).finally(() => setLoaded(true));
  }, [open, loaded]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250);
  }, [open]);

  const send = async (text) => {
    const message = text.trim();
    if (!message || busy) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "", pending: true }]);
    const setLast = (content, extra = {}) =>
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content, ...extra }]);
    try {
      const final = await streamPost("/chat", { session_id: getSessionId(), message, lang }, (txt) => setLast(txt, { pending: true }));
      setLast(final);
    } catch (err) {
      setLast(err.status === 429 ? t("chat.limit") : t("chat.error"), { error: true });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    localStorage.removeItem(SID_KEY);
    setMessages([]);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            key="chat"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label={t("chat.title")}
            className="fixed z-[60] bottom-0 right-0 sm:bottom-24 sm:right-6 w-full sm:w-[380px] h-[85vh] h-[85dvh] sm:h-[min(560px,calc(100dvh-8rem))] flex flex-col overflow-hidden bg-[#11151D] border border-[rgba(146,153,166,0.2)] sm:rounded-sm shadow-2xl"
            data-testid="chat-panel"
          >
            <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-[rgba(146,153,166,0.15)]">
              <div className="flex items-center gap-3">
                <LogoMark className="h-6" />
                <div className="ml-2">
                  <p className="font-head text-sm font-semibold text-white">{t("chat.title")}</p>
                  <p className="text-[11px] text-[#9299A6]">{t("chat.subtitle")}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={reset} disabled={busy} title={t("chat.reset")} aria-label={t("chat.reset")} className="p-2 text-[#9299A6] hover:text-white disabled:opacity-40" data-testid="chat-reset">
                  <RotateCcw size={16} />
                </button>
                <button type="button" onClick={() => setOpen(false)} aria-label={t("chat.close")} className="p-2 text-[#9299A6] hover:text-white" data-testid="chat-close">
                  <X size={18} />
                </button>
              </div>
            </header>

            <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-3" data-testid="chat-messages" aria-live="polite">
              <Bubble role="assistant">{t("chat.greeting")}</Bubble>
              {messages.map((m, i) => (
                <Bubble key={i} role={m.role} testId={`chat-msg-${m.role}-${i}`}>
                  {m.pending && !m.content ? <span className="text-[#9299A6]">{t("chat.thinking")}</span> : <RichText text={m.content} />}
                </Bubble>
              ))}
              {messages.length === 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {t("chat.suggestions").map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="text-xs text-white border border-[rgba(146,153,166,0.3)] px-3 py-1.5 rounded-sm hover:border-[#FF1744] hover:text-[#FF1744] transition-colors" data-testid="chat-suggestion">
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="shrink-0 flex items-center gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[rgba(146,153,166,0.15)]"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={1000}
                placeholder={t("chat.placeholder")}
                aria-label={t("chat.placeholder")}
                className="flex-1 bg-[#080A0F] border border-[rgba(146,153,166,0.25)] rounded-sm px-3 py-2.5 text-sm text-white placeholder-[#5c6470] focus:outline-none focus:border-[#FF1744]"
                data-testid="chat-input"
              />
              <button type="submit" disabled={busy || !input.trim()} aria-label={t("chat.send")} className="h-10 w-10 flex items-center justify-center bg-[#FF1744] text-white rounded-sm hover:bg-[#D50032] transition-colors disabled:opacity-50" data-testid="chat-send">
                <Send size={16} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? t("chat.close") : t("chat.open")}
        aria-expanded={open}
        className={`fixed z-[61] bottom-5 right-5 sm:bottom-6 sm:right-6 h-14 w-14 items-center justify-center rounded-sm bg-[#FF1744] text-white shadow-lg glow-red hover:bg-[#D50032] transition-colors ${open ? "hidden sm:flex" : "flex"}`}
        data-testid="chat-toggle"
      >
        {open ? <X size={22} /> : <MessageSquare size={22} />}
      </button>
    </>
  );
}
