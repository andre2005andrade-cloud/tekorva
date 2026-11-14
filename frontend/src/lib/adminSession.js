import { useEffect } from "react";
import { adminLogout } from "./adminApi";

// Per-tab admin session marker. sessionStorage survives reloads but is cleared
// when the tab is closed, so leaving the back-office (closing the tab or going
// back to the public site) forces a new login.
const KEY = "tekorva_admin_session";

export const markAdminSession = () => {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* ignore */
  }
};

export const hasAdminSession = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export async function endAdminSession() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  await adminLogout().catch(() => {});
}

export function preferredSitePath() {
  try {
    const lang = localStorage.getItem("tekorva_lang");
    return lang === "en" ? "/en" : "/pt";
  } catch {
    return "/pt";
  }
}

// Shift+F10 anywhere in the back-office (login, panel, print): log out and return to the site.
export function useAdminExitShortcut(navigate) {
  useEffect(() => {
    const onKey = async (e) => {
      if (e.shiftKey && e.key === "F10") {
        e.preventDefault();
        await endAdminSession();
        navigate(preferredSitePath(), { replace: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
}
