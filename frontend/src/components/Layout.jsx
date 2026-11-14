import React, { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { LanguageProvider } from "../i18n/LanguageContext";
import { getConfig } from "../lib/api";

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

export function Layout() {
  const { data: config } = useQuery({ queryKey: ["config"], queryFn: getConfig });

  return (
    <LanguageProvider>
      <ScrollManager />
      <div className="min-h-screen flex flex-col bg-[#080A0F]">
        <Header />
        <main className="flex-1">
          <Outlet context={{ config }} />
        </main>
        <Footer config={config} />
      </div>
    </LanguageProvider>
  );
}
