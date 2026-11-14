import React from "react";

// Stylised geometric "T" mark with small dispersing red squares — brand placeholder.
export function LogoMark({ size = 36, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* T shape */}
      <rect x="6" y="7" width="28" height="6" fill="currentColor" />
      <rect x="17" y="7" width="6" height="30" fill="currentColor" />
      {/* dispersing red squares */}
      <rect x="37" y="8" width="5" height="5" fill="#FF1744" />
      <rect x="40" y="17" width="3.5" height="3.5" fill="#FF1744" className="pulse-dot" />
      <rect x="34" y="24" width="3" height="3" fill="#FF1744" opacity="0.7" />
      <rect x="42" y="27" width="2.5" height="2.5" fill="#FF1744" opacity="0.5" />
    </svg>
  );
}

export function Logo({ onClick, withSlogan = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none" onClick={onClick} data-testid="brand-logo">
      <LogoMark size={34} className="text-white" />
      <div className="leading-none">
        <span className="font-head font-extrabold tracking-tight text-xl text-white">
          TEK<span className="text-[#FF1744]">ORVA</span>
        </span>
        {withSlogan && (
          <span className="block text-[10px] uppercase tracking-[0.3em] text-[#9299A6] mt-1">
            Technology Solutions
          </span>
        )}
      </div>
    </div>
  );
}
