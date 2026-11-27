import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { ChatWidget } from "./ChatWidget";
import { LanguageProvider } from "../i18n/LanguageContext";
import { getConfig } from "../lib/api";
import { hasAdminSession, endAdminSession } from "../lib/adminSession";
import { ThemeContext, useThemeState } from "../lib/theme";

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname, hash]);
  return null;
}

// Hidden shortcut: Shift+F10 opens the private back-office.
function AdminShortcut() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e) => {
      if (e.shiftKey && e.key === "F10") {
        e.preventDefault();
        navigate("/admin");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
  return null;
}

// Returning to the public site from the back-office ends the admin session.
function AdminAutoLogout() {
  useEffect(() => {
    if (hasAdminSession()) endAdminSession();
  }, []);
  return null;
}

export function Layout() {
  const { data: config } = useQuery({ queryKey: ["config"], queryFn: getConfig });
  const themeState = useThemeState();

  return (
    <ThemeContext.Provider value={themeState}>
    <LanguageProvider>
      <ScrollManager />
      <AdminShortcut />
      <AdminAutoLogout />
      <div className="min-h-screen flex flex-col bg-[#080A0F]">
        <Header />
        <main className="flex-1">
          <Outlet context={{ config }} />
        </main>
        <Footer config={config} />
        <ChatWidget />
      </div>
    </LanguageProvider>
    </ThemeContext.Provider>
  );
}
