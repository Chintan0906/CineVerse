import { useEffect, useState } from "react";
import { CineVerseEmblem } from "./CineVerseLogo";
import GlassButterfly from "./GlassButterfly";
import "./ButterflyIntro.css";
import { isTv } from "../../tv/tvMode";

const SESSION_KEY = "cineverse_butterfly_intro_v1";
const INTRO_DURATION_MS = 3460;
const SKIP_FADE_MS = 340;

// Glass droplets shed behind the butterfly as it climbs
const PRISM_MOTES = [
  { x: "47%", y: "52%", s: "5px", c: "#a5f3fc", dx: "-46px", dy: "120px", dur: "1.5s", delay: "0.45s" },
  { x: "53%", y: "54%", s: "4px", c: "#ffffff", dx: "40px", dy: "138px", dur: "1.6s", delay: "0.55s" },
  { x: "50%", y: "58%", s: "3px", c: "#67e8f9", dx: "-14px", dy: "150px", dur: "1.4s", delay: "0.7s" },
  { x: "44%", y: "48%", s: "4px", c: "#bae6fd", dx: "-92px", dy: "90px", dur: "1.7s", delay: "0.85s" },
  { x: "56%", y: "49%", s: "3px", c: "#fdba74", dx: "96px", dy: "102px", dur: "1.6s", delay: "0.95s" },
  { x: "49%", y: "55%", s: "2.5px", c: "#ffffff", dx: "-34px", dy: "166px", dur: "1.5s", delay: "1.1s" },
  { x: "52%", y: "50%", s: "5px", c: "#5eead4", dx: "58px", dy: "154px", dur: "1.7s", delay: "1.3s" },
  { x: "48%", y: "46%", s: "3px", c: "#ffffff", dx: "-60px", dy: "182px", dur: "1.5s", delay: "1.45s" },
  { x: "55%", y: "44%", s: "4px", c: "#a5f3fc", dx: "30px", dy: "196px", dur: "1.45s", delay: "1.6s" },
  { x: "58%", y: "40%", s: "2.5px", c: "#ffffff", dx: "-8px", dy: "190px", dur: "1.35s", delay: "1.75s" },
];

export default function ButterflyIntro() {
  const [visible, setVisible] = useState(() => {
    // Too heavy for most TV processors, so TVs go straight to the site
    if (typeof window === "undefined" || isTv) return false;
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

    // Other animations (the snow) pause while they are hidden behind the intro
    document.documentElement.classList.add("cv-intro");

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
      document.documentElement.classList.remove("cv-intro");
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

      <GlassButterfly />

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
