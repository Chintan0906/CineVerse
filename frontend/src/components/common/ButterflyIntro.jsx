import { useEffect, useState } from "react";
import { CineVerseEmblem } from "./CineVerseLogo";
import "./ButterflyIntro.css";

const SESSION_KEY = "cineverse_butterfly_intro_v1";
const INTRO_DURATION_MS = 3460;
const SKIP_FADE_MS = 340;

// Subtle iridescent prism motes drifting as the butterfly takes off
const PRISM_MOTES = [
  { x: "47%", y: "48%", s: "4px", c: "#67e8f9", dx: "-72px", dy: "-86px", dur: "1.9s", delay: "0.95s" },
  { x: "53%", y: "46%", s: "5px", c: "#c084fc", dx: "88px", dy: "-104px", dur: "2.0s", delay: "0.98s" },
  { x: "49%", y: "54%", s: "3px", c: "#f472b6", dx: "-52px", dy: "-118px", dur: "1.8s", delay: "1.08s" },
  { x: "55%", y: "50%", s: "4px", c: "#38bdf8", dx: "126px", dy: "-92px", dur: "2.1s", delay: "1.12s" },
  { x: "58%", y: "44%", s: "3px", c: "#fda4af", dx: "160px", dy: "-148px", dur: "1.8s", delay: "1.26s" },
  { x: "52%", y: "42%", s: "3px", c: "#a78bfa", dx: "64px", dy: "-165px", dur: "1.9s", delay: "1.22s" },
  { x: "62%", y: "39%", s: "4px", c: "#22d3ee", dx: "190px", dy: "-160px", dur: "1.75s", delay: "1.34s" },
  { x: "44%", y: "50%", s: "3px", c: "#818cf8", dx: "-94px", dy: "-58px", dur: "1.85s", delay: "1.02s" },
  { x: "64%", y: "34%", s: "3px", c: "#e879f9", dx: "215px", dy: "-195px", dur: "1.65s", delay: "1.42s" },
  { x: "46%", y: "43%", s: "2.5px", c: "#ffffff", dx: "-44px", dy: "-132px", dur: "1.9s", delay: "1.15s" },
  { x: "56%", y: "47%", s: "2.5px", c: "#ffffff", dx: "110px", dy: "-126px", dur: "1.85s", delay: "1.28s" },
  { x: "67%", y: "30%", s: "3.5px", c: "#67e8f9", dx: "235px", dy: "-205px", dur: "1.6s", delay: "1.52s" },
];

function ButterflyWingHalf({ side, gradSuffix }) {
  const isLeft = side === "left";
  const gUpper = `bf-wing-upper-${gradSuffix}`;
  const gLower = `bf-wing-lower-${gradSuffix}`;
  const gSheen = `bf-wing-sheen-${gradSuffix}`;
  const gRim = `bf-wing-rim-${gradSuffix}`;

  return (
    <svg
      className={`bf-wing-svg ${isLeft ? "is-mirrored" : ""}`}
      viewBox="0 0 180 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        {/* Liquid-glass iridescent forewing gradient */}
        <linearGradient id={gUpper} x1="0%" y1="95%" x2="96%" y2="8%">
          <stop offset="0%" stopColor="#090c18" />
          <stop offset="18%" stopColor="#2563eb" />
          <stop offset="44%" stopColor="#22d3ee" />
          <stop offset="68%" stopColor="#8b5cf6" />
          <stop offset="88%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#fda4af" />
        </linearGradient>

        {/* Sculpted prism hindwing gradient */}
        <linearGradient id={gLower} x1="4%" y1="8%" x2="88%" y2="96%">
          <stop offset="0%" stopColor="#0b1024" />
          <stop offset="22%" stopColor="#4f46e5" />
          <stop offset="52%" stopColor="#06b6d4" />
          <stop offset="78%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>

        {/* Glossy reflective specular sheen */}
        <linearGradient id={gSheen} x1="10%" y1="0%" x2="82%" y2="88%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
          <stop offset="28%" stopColor="#bae6fd" stopOpacity="0.22" />
          <stop offset="58%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#fbcfe8" stopOpacity="0.28" />
        </linearGradient>

        {/* Obsidian-prism outer wing contour */}
        <linearGradient id={gRim} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#c084fc" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#fda4af" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {/* LOWER HINDWING */}
      <path
        d="M 4 134 C 36 130, 88 134, 120 154 C 138 166, 134 196, 110 216 C 88 234, 52 246, 30 226 C 14 212, 8 178, 4 134 Z"
        fill={`url(#${gLower})`}
        stroke="#030408"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Hindwing inner glossy prism facet */}
      <path
        d="M 12 142 C 42 140, 82 144, 108 160 C 120 168, 116 190, 98 206 C 78 222, 48 228, 34 212 C 20 196, 16 172, 12 142 Z"
        fill={`url(#${gSheen})`}
        opacity="0.65"
      />
      {/* Hindwing delicate curved veins */}
      <path
        d="M 8 140 C 44 152, 84 162, 118 166 M 8 142 C 40 168, 72 190, 98 214 M 8 144 C 28 178, 44 206, 54 228"
        stroke="rgba(3, 5, 12, 0.45)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M 4 134 C 36 130, 88 134, 120 154 C 138 166, 134 196, 110 216 C 88 234, 52 246, 30 226 C 14 212, 8 178, 4 134 Z"
        stroke={`url(#${gRim})`}
        strokeWidth="1.15"
        opacity="0.9"
      />

      {/* UPPER FOREWING */}
      <path
        d="M 4 126 C 16 92, 52 46, 112 24 C 146 12, 174 28, 172 60 C 170 90, 146 116, 110 128 C 76 138, 34 138, 4 126 Z"
        fill={`url(#${gUpper})`}
        stroke="#030408"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Forewing specular liquid-glass highlight */}
      <path
        d="M 16 116 C 32 88, 66 52, 116 34 C 142 25, 158 34, 156 54 C 154 72, 132 90, 96 102 C 62 114, 34 120, 16 116 Z"
        fill={`url(#${gSheen})`}
        opacity="0.82"
      />
      {/* Clean symmetrical dark-glass venation */}
      <path
        d="M 10 124 C 54 88, 108 58, 164 42 M 12 126 C 58 102, 112 84, 166 74 M 12 126 C 58 118, 106 110, 142 106"
        stroke="rgba(3, 5, 12, 0.42)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Sleek pearlescent leading-edge rim */}
      <path
        d="M 4 126 C 16 92, 52 46, 112 24 C 146 12, 174 28, 172 60 C 170 90, 146 116, 110 128 C 76 138, 34 138, 4 126 Z"
        stroke={`url(#${gRim})`}
        strokeWidth="1.25"
        opacity="0.95"
      />
      {/* Subtle luminous jewel accents near wingtips */}
      <circle cx="148" cy="48" r="2.8" fill="#ffffff" opacity="0.88" />
      <circle cx="136" cy="64" r="1.8" fill="#a5f3fc" opacity="0.78" />
      <circle cx="96" cy="196" r="2.2" fill="#fbcfe8" opacity="0.76" />
    </svg>
  );
}

export default function ButterflyIntro() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return sessionStorage.getItem(SESSION_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [skipping, setSkipping] = useState(false);

  const finishIntro = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore storage restrictions
    }
    setVisible(false);
  };

  const handleSkip = () => {
    if (skipping) return;
    setSkipping(true);
    window.setTimeout(finishIntro, SKIP_FADE_MS);
  };

  useEffect(() => {
    if (!visible) return undefined;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore
    }

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    const timer = window.setTimeout(
      finishIntro,
      reducedMotion ? 1380 : INTRO_DURATION_MS
    );

    const onKeyDown = (e) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        handleSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`bf-intro-overlay ${skipping ? "is-skipping" : ""}`}
      role="presentation"
      aria-label="Opening CineVerse"
      onClick={handleSkip}
    >
      {/* Translucent frosted Liquid Glass layer over the live blurred website */}
      <div className="bf-liquid-glass-backdrop" aria-hidden="true">
        <div className="bf-liquid-caustic" />
        <div className="bf-liquid-rim" />
      </div>

      {/* Dramatic iridescent spotlight aura on deep glass */}
      <div className="bf-intro-aura" aria-hidden="true" />

      {/* Drifting prism motes */}
      <div className="bf-intro-motes" aria-hidden="true">
        {PRISM_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="bf-mote"
            style={{
              "--x": m.x,
              "--y": m.y,
              "--s": m.s,
              "--c": m.c,
              "--dx": m.dx,
              "--dy": m.dy,
              "--dur": m.dur,
              "--delay": m.delay,
            }}
          />
        ))}
      </div>

      {/* CineVerse logo reveals inside frosted liquid glass & gently zooms */}
      <div className="bf-logo-stage" aria-hidden="true">
        <div className="bf-logo-glass-pill">
          <div className="bf-logo-emblem-shell">
            <CineVerseEmblem size={68} />
          </div>
          <div className="bf-logo-wordmark-wrap">
            <span className="bf-logo-wordmark">
              <span className="bf-word-cine">CINE</span>
              <span className="bf-word-verse">VERSE</span>
              <span className="bf-word-dot" />
            </span>
            <span className="bf-word-sheen" />
          </div>
          <span className="bf-logo-sub">Beyond Entertainment</span>
        </div>
      </div>

      {/* Symmetrical 3D iridescent butterfly */}
      <div className="bf-flight-path" aria-hidden="true">
        <div className="bf-butterfly-3d">
          <div className="bf-wake-glow" />
          <div className="bf-wing-wrap is-left">
            <ButterflyWingHalf side="left" gradSuffix="l" />
          </div>
          <div className="bf-wing-wrap is-right">
            <ButterflyWingHalf side="right" gradSuffix="r" />
          </div>

          {/* Sleek obsidian sculpted body & antennae */}
          <svg
            className="bf-body-svg"
            viewBox="0 0 56 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="bf-body-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0f172a" />
                <stop offset="48%" stopColor="#38bdf8" stopOpacity="0.88" />
                <stop offset="62%" stopColor="#c084fc" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#020308" />
              </linearGradient>
            </defs>
            {/* Symmetrical curved antennae */}
            <path
              d="M 25 58 C 19 36, 12 20, 4 10 M 31 58 C 37 36, 44 20, 52 10"
              stroke="rgba(165, 243, 252, 0.85)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="4" cy="10" r="2.6" fill="#67e8f9" />
            <circle cx="52" cy="10" r="2.6" fill="#e879f9" />
            {/* Head */}
            <circle cx="28" cy="64" r="7.5" fill="url(#bf-body-grad)" stroke="#020308" strokeWidth="1.6" />
            {/* Thorax */}
            <ellipse cx="28" cy="96" rx="9" ry="24" fill="url(#bf-body-grad)" stroke="#020308" strokeWidth="1.8" />
            {/* Tapered abdomen */}
            <path
              d="M 21 118 C 20 148, 22 184, 28 206 C 34 184, 36 148, 35 118 Z"
              fill="url(#bf-body-grad)"
              stroke="#020308"
              strokeWidth="1.6"
            />
            {/* Specular highlight spine */}
            <path
              d="M 27 72 L 27 194"
              stroke="rgba(255, 255, 255, 0.42)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <button
        type="button"
        className="bf-skip-btn"
        onClick={(e) => {
          e.stopPropagation();
          handleSkip();
        }}
      >
        Skip
      </button>
    </div>
  );
}
