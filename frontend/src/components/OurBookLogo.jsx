import React from 'react';

export default function OurBookLogo({ size = 44, showTagline = true, compact = false }) {
  return (
    <div className="ob-logo-wrap" style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 10 : 14 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="ob-logo-mark"
        aria-label="OurBook Logo"
      >
        <defs>
          <linearGradient id="obg-bg" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1A2238" />
            <stop offset="100%" stopColor="#090D16" />
          </linearGradient>
          <linearGradient id="obg-coral" x1="20" y1="26" x2="100" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF4D5A" />
            <stop offset="55%" stopColor="#FF7849" />
            <stop offset="100%" stopColor="#FFB020" />
          </linearGradient>
          <linearGradient id="obg-mint" x1="34" y1="74" x2="96" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06D6A0" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect
          x="6"
          y="6"
          width="108"
          height="108"
          rx="28"
          fill="url(#obg-bg)"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="2.5"
        />
        <path
          d="M24 38C24 33.5817 27.5817 30 32 30H48C54.6274 30 60 35.3726 60 42V88C54 83.5 46 81 36 81H29C26.2386 81 24 78.7614 24 76V38Z"
          fill="url(#obg-coral)"
          fillOpacity="0.22"
          stroke="url(#obg-coral)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M96 38C96 33.5817 92.4183 30 88 30H72C65.3726 30 60 35.3726 60 42V88C66 83.5 74 81 84 81H91C93.7614 81 96 78.7614 96 76V38Z"
          fill="url(#obg-mint)"
          fillOpacity="0.18"
          stroke="url(#obg-mint)"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M32 68C44 68 48 48 60 48C72 48 76 68 88 68"
          stroke="url(#obg-coral)"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M37 74H47M73 74H83"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="60" cy="48" r="7.5" fill="#0B0F1A" stroke="#FFB020" strokeWidth="3.5" />
        <circle cx="60" cy="48" r="2.7" fill="#06D6A0" />
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ob-brand-text" style={{ fontSize: compact ? 20 : 26 }}>
            Our<span className="ob-brand-accent">Book</span>
          </span>
          <span className="ob-ridenow-pill">RIDENOW</span>
        </div>
        {showTagline && (
          <span className="ob-brand-sub">Smart Ride &amp; Bus Ticket Platform</span>
        )}
      </div>
    </div>
  );
}
