import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { useI18n, LANGS } from "../i18n/LanguageContext";

function LangSwitch({ className = "", onChange, idPrefix = "" }) {
  const { lang, setLang } = useI18n();
  return (
    <div className={`flex items-center gap-2 text-sm font-medium ${className}`} data-testid={`${idPrefix}language-switcher`}>
      {LANGS.map((l, i) => (
        <React.Fragment key={l}>
          {i > 0 && <span className="text-[#2A2F3A]">|</span>}
          <button
            type="button"
            data-testid={`${idPrefix}lang-${l}`}
            onClick={() => {
              setLang(l);
              onChange && onChange();
            }}
            className={`uppercase tracking-wide transition-colors duration-300 ${
              lang === l ? "text-[#FF1744]" : "text-[#9299A6] hover:text-white"
            }`}
            aria-pressed={lang === l}
          >
            {l}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

export function Header() {
  const { t, to } = useI18n();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const navItems = [
    { key: "home", path: "/" },
    { key: "services", path: "/servicos" },
    { key: "about", path: "/sobre" },
    { key: "contact", path: "/contactos" },
  ];

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors duration-300 ${
      isActive ? "text-white" : "text-[#9299A6] hover:text-white"
    }`;

  return (
    <header
      data-testid="site-header"
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 border-b ${
        scrolled || open
          ? "bg-[#080A0F]/90 backdrop-blur-md border-[rgba(146,153,166,0.15)]"
          : "bg-transparent border-transparent"
      }`}
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex h-[72px] items-center justify-between">
          <Link to={to("/")} data-testid="nav-logo-link" aria-label="TEKORVA">
            <Logo />
          </Link>

          <nav className="hidden lg:flex items-center gap-9">
            {navItems.map((item) => (
              <NavLink
                key={item.key}
                to={to(item.path)}
                end={item.path === "/"}
                className={linkClass}
                data-testid={`nav-${item.key}`}
              >
                {t(`nav.${item.key}`)}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-6">
            <LangSwitch />
            <ThemeToggle />
            <Link
              to={to("/orcamento")}
              data-testid="nav-quote-button"
              className="bg-[#FF1744] text-white text-sm font-semibold px-5 py-2.5 rounded-sm hover:bg-[#D50032] transition-colors duration-300"
            >
              {t("nav.quote")}
            </Link>
          </div>

          <div className="lg:hidden flex items-center gap-2">
          <ThemeToggle idPrefix="mobile-" />
          <button
            type="button"
            className="text-white p-2 -mr-2"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={open}
            data-testid="mobile-menu-toggle"
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            key="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="lg:hidden overflow-hidden bg-[#080A0F] border-b border-[rgba(146,153,166,0.15)]"
            data-testid="mobile-menu"
          >
            <div className="px-5 py-6 flex flex-col gap-5">
              {navItems.map((item) => (
                <NavLink
                  key={item.key}
                  to={to(item.path)}
                  end={item.path === "/"}
                  className={({ isActive }) =>
                    `text-lg font-head font-medium ${isActive ? "text-[#FF1744]" : "text-white"}`
                  }
                  data-testid={`mobile-nav-${item.key}`}
                >
                  {t(`nav.${item.key}`)}
                </NavLink>
              ))}
              <Link
                to={to("/orcamento")}
                data-testid="mobile-nav-quote-button"
                className="bg-[#FF1744] text-white text-center text-base font-semibold px-5 py-3 rounded-sm hover:bg-[#D50032] transition-colors"
              >
                {t("nav.quote")}
              </Link>
              <div className="pt-2 border-t border-[rgba(146,153,166,0.15)]">
                <LangSwitch className="pt-4" idPrefix="mobile-" onChange={() => setOpen(false)} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
