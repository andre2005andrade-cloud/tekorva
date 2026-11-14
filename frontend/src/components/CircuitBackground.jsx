import React from "react";

// Subtle circuit-board inspired SVG background. Pure decoration.
export function CircuitBackground({ className = "" }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.18]"
        viewBox="0 0 800 600"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="#9299A6" strokeWidth="1">
          <path className="circuit-line" d="M0 120 H220 V60 H420" />
          <path className="circuit-line" d="M800 200 H560 V300 H360" />
          <path className="circuit-line" d="M0 420 H180 V520 H500 V460 H800" />
          <path className="circuit-line" d="M120 600 V440 H60" />
          <path className="circuit-line" d="M680 0 V140 H540" />
        </g>
        <g fill="#FF1744">
          <circle cx="220" cy="120" r="4" />
          <circle cx="420" cy="60" r="4" className="pulse-dot" />
          <circle cx="560" cy="200" r="4" />
          <circle cx="360" cy="300" r="4" className="pulse-dot" />
          <circle cx="180" cy="420" r="4" className="pulse-dot" />
          <circle cx="500" cy="520" r="4" />
          <circle cx="540" cy="140" r="4" />
        </g>
        <g fill="#9299A6" opacity="0.6">
          <rect x="216" y="56" width="8" height="8" />
          <rect x="356" y="296" width="8" height="8" />
          <rect x="496" y="456" width="8" height="8" />
        </g>
      </svg>
    </div>
  );
}
