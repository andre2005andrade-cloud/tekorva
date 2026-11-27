import React from "react";
import { useTheme } from "../lib/theme";

const asset = (name, theme) => `/brand/${name}${theme === "light" ? "-dark" : ""}.png`;

// TEKORVA brand: TK mark + wordmark from the official logo, with the
// signature animated red squares dispersing from the K.
export function LogoMark({ className = "h-8", onDark = false }) {
  const { theme } = useTheme();
  return (
    <span className={`relative inline-flex items-center ${className}`}>
      <img src={asset("tekorva-mark", onDark ? "dark" : theme)} alt="" aria-hidden="true" className="h-full w-auto" />
      <svg
        className="tk-brand absolute -right-3 top-0 h-full w-4 overflow-visible"
        viewBox="0 0 16 32"
        aria-hidden="true"
      >
        <rect x="3" y="2" width="4" height="4" fill="#FF1744" className="pulse-dot" />
        <rect x="10" y="9" width="3" height="3" fill="#FF1744" opacity="0.7" className="pulse-dot [animation-delay:0.8s]" />
        <rect x="5" y="16" width="2.5" height="2.5" fill="#FF1744" opacity="0.5" className="pulse-dot [animation-delay:1.6s]" />
      </svg>
    </span>
  );
}

export function Logo({ withSlogan = false, onDark = false }) {
  const { theme } = useTheme();
  const shade = onDark ? "dark" : theme;
  return (
    <div className="flex items-center gap-5 select-none" data-testid="brand-logo">
      <LogoMark className="h-8" onDark={onDark} />
      <span className="tk-brand-line h-7 w-px bg-[#FF1744]/70" aria-hidden="true" />
      <div className="leading-none">
        <img src={asset("tekorva-wordmark", shade)} alt="TEKORVA" className="h-[15px] w-auto" />
        {withSlogan && (
          <span className="block text-[9px] uppercase tracking-[0.32em] text-[#9299A6] mt-2">
            Technology Solutions
          </span>
        )}
      </div>
    </div>
  );
}
