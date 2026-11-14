import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { getSummary } from "./adminApi";

const POLL_MS = 30000;
const BASE_ICON = "/favicon-32.png";

function setFavicon(href) {
  document.querySelectorAll('link[rel="icon"]').forEach((l) => l.setAttribute("href", href));
}

// Draws the TK icon with a red count badge (e.g. "3", "9+").
function badgeIcon(count) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 64;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, size, size);
      const r = 19;
      ctx.beginPath();
      ctx.arc(size - r, r, r, 0, Math.PI * 2);
      ctx.fillStyle = "#FF1744";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#080A0F";
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 24px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(count > 9 ? "9+" : String(count), size - r, r + 1);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => resolve(BASE_ICON);
    img.src = BASE_ICON;
  });
}

/**
 * Polls unanswered counts while the panel is open. Shows "(N)" in the tab
 * title and a red badge on the favicon; toasts and calls onNewQuote when new
 * quote requests arrive.
 */
export function useRequestAlerts({ enabled, baseTitle, onNew, onSummary }) {
  const prev = useRef(null);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;
  const onSummaryRef = useRef(onSummary);
  onSummaryRef.current = onSummary;

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;

    const apply = async (s) => {
      const total = s.quotes_new + s.contacts_new;
      document.title = total > 0 ? `(${total}) ${baseTitle}` : baseTitle;
      setFavicon(total > 0 ? await badgeIcon(total) : BASE_ICON);
    };

    const tick = async () => {
      try {
        const s = await getSummary();
        if (stopped) return;
        const p = prev.current;
        if (p) {
          const newQuotes = s.quotes_new - p.quotes_new;
          const newContacts = s.contacts_new - p.contacts_new;
          if (newQuotes > 0) toast.info(newQuotes === 1 ? "Chegou um novo pedido de orçamento" : `Chegaram ${newQuotes} novos pedidos de orçamento`);
          if (newContacts > 0) toast.info(newContacts === 1 ? "Chegou uma nova mensagem de contacto" : `Chegaram ${newContacts} novas mensagens`);
          if (newQuotes > 0 || newContacts > 0) onNewRef.current?.();
        }
        prev.current = s;
        onSummaryRef.current?.(s);
        apply(s);
      } catch {
        /* network hiccup: try again next tick */
      }
    };

    tick();
    const id = setInterval(tick, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      setFavicon(BASE_ICON);
    };
  }, [enabled, baseTitle]);

  // Keep the baseline in sync when the admin answers/reopens items locally.
  return {
    refresh: async () => {
      try {
        const s = await getSummary();
        prev.current = s;
        onSummaryRef.current?.(s);
        const total = s.quotes_new + s.contacts_new;
        document.title = total > 0 ? `(${total}) ${baseTitle}` : baseTitle;
        setFavicon(total > 0 ? await badgeIcon(total) : BASE_ICON);
      } catch {
        /* ignore */
      }
    },
  };
}
