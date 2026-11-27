import React, { useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Phone, MapPin, Facebook, Instagram, Linkedin } from "lucide-react";
import { Logo } from "./Logo";
import { useI18n } from "../i18n/LanguageContext";
import { SERVICES } from "../data/services";

export function Footer({ config }) {
  const { t, to, lang } = useI18n();
  const year = new Date().getFullYear();
  const navigate = useNavigate();
  const taps = useRef([]);

  // Hidden access: 5 taps on the logo within 3 seconds opens the back-office.
  const onLogoTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((ts) => now - ts < 3000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      navigate("/admin");
    }
  };

  const navItems = [
    { key: "home", path: "/" },
    { key: "services", path: "/servicos" },
    { key: "about", path: "/sobre" },
    { key: "contact", path: "/contactos" },
    { key: "quote", path: "/orcamento" },
    { key: "track", path: "/estado-reparacao", label: t("track.nav") },
  ];

  const socials = config?.socials || {};
  const socialLinks = [
    { key: "facebook", url: socials.facebook, Icon: Facebook },
    { key: "instagram", url: socials.instagram, Icon: Instagram },
    { key: "linkedin", url: socials.linkedin, Icon: Linkedin },
  ];

  return (
    <footer className="tk-dark-island relative border-t border-[rgba(146,153,166,0.15)] bg-[#080A0F]" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          <div className="lg:col-span-1">
            <div onClick={onLogoTap} className="inline-block cursor-default [-webkit-tap-highlight-color:transparent]" data-testid="footer-logo">
              <Logo withSlogan onDark />
            </div>
            <p className="mt-5 text-sm text-[#9299A6] leading-relaxed max-w-xs">
              {t("footer.tagline")}
            </p>
            <div className="mt-6 flex items-center gap-3">
              {socialLinks.map(({ key, url, Icon }) => (
                <a
                  key={key}
                  href={url || "#"}
                  target={url ? "_blank" : undefined}
                  rel={url ? "noopener noreferrer" : undefined}
                  aria-label={key}
                  data-testid={`footer-social-${key}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-sm border border-[rgba(146,153,166,0.2)] text-[#9299A6] transition-colors hover:border-[#FF1744] hover:text-[#FF1744] ${
                    url ? "" : "opacity-50 pointer-events-none"
                  }`}
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-head text-sm font-semibold uppercase tracking-wider text-white">
              {t("footer.navTitle")}
            </h4>
            <ul className="mt-5 space-y-3">
              {navItems.map((item) => (
                <li key={item.key}>
                  <Link
                    to={to(item.path)}
                    className="text-sm text-[#9299A6] hover:text-[#FF1744] transition-colors"
                    data-testid={`footer-nav-${item.key}`}
                  >
                    {item.label || t(`nav.${item.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-head text-sm font-semibold uppercase tracking-wider text-white">
              {t("footer.servicesTitle")}
            </h4>
            <ul className="mt-5 space-y-3">
              {SERVICES.map((s) => (
                <li key={s.id}>
                  <Link
                    to={to("/servicos") + `#${s.id}`}
                    className="text-sm text-[#9299A6] hover:text-[#FF1744] transition-colors"
                    data-testid={`footer-service-${s.id}`}
                  >
                    {s[lang].title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-head text-sm font-semibold uppercase tracking-wider text-white">
              {t("footer.contactTitle")}
            </h4>
            <ul className="mt-5 space-y-3 text-sm text-[#9299A6]">
              {config?.email && (
                <li className="flex items-start gap-3">
                  <Mail size={16} className="mt-0.5 text-[#FF1744] shrink-0" />
                  <a href={`mailto:${config.email}`} className="hover:text-white transition-colors break-all">
                    {config.email}
                  </a>
                </li>
              )}
              {config?.phone && (
                <li className="flex items-start gap-3">
                  <Phone size={16} className="mt-0.5 text-[#FF1744] shrink-0" />
                  <a href={`tel:${config.phone.replace(/\s/g, "")}`} className="hover:text-white transition-colors">
                    {config.phone}
                  </a>
                </li>
              )}
              {config?.location && (
                <li className="flex items-start gap-3">
                  <MapPin size={16} className="mt-0.5 text-[#FF1744] shrink-0" />
                  <span>{config.location}</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-[rgba(146,153,166,0.15)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-[#9299A6]">
            © {year} TEKORVA — Technology Solutions. {t("footer.rights")}
          </p>
          <div className="flex items-center gap-6">
            <Link to={to("/legal/privacidade")} className="text-xs text-[#9299A6] hover:text-white transition-colors" data-testid="footer-privacy">
              {t("footer.privacy")}
            </Link>
            <Link to={to("/legal/termos")} className="text-xs text-[#9299A6] hover:text-white transition-colors" data-testid="footer-terms">
              {t("footer.terms")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
