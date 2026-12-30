import { useEffect, useRef } from "react";
import { Snowflake } from "lucide-react";
import { usePreferences } from "../../hooks/usePreferences";
import "./Snowfall.css";
import { isTv } from "../../tv/tvMode";

function createFlake(width, height, y = Math.random() * height) {
  const depth = Math.random();
  return {
    x: Math.random() * width,
    y,
    radius: 0.8 + depth * 2.4,
    speed: 25 + depth * 55, // px per second
    drift: 8 + Math.random() * 18,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.35 + depth * 0.5,
  };
}

function SnowCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;

    let width = 0;
    let height = 0;
    let flakes = [];
    let frame = 0;
    let last = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(160, Math.round(width / 9));
      flakes = Array.from({ length: count }, () => createFlake(width, height));
    };

    const draw = (now) => {
      if (document.documentElement.classList.contains("cv-intro")) {
        last = now;
        frame = window.requestAnimationFrame(draw);
        return;
      }
      // Cap the step so flakes don't jump after the tab was in the background
      const step = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#fff";
      for (const flake of flakes) {
        flake.y += flake.speed * step;
        flake.phase += step;
        if (flake.y - flake.radius > height) Object.assign(flake, createFlake(width, height, -4));
        ctx.globalAlpha = flake.alpha;
        ctx.beginPath();
        ctx.arc(flake.x + Math.sin(flake.phase) * flake.drift, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = window.requestAnimationFrame(draw);
    };

    resize();
    frame = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="cv-snow-canvas" aria-hidden="true" />;
}

/** Falling snow with an on/off button. On unless the visitor turns it off or has asked for less motion. */
export default function Snowfall() {
  const { preferences, setPreferences } = usePreferences();
  const enabled = preferences.snow !== false;
  const reducedMotion =
    preferences.motion === "reduce" ||
    (preferences.motion !== "full" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  if (reducedMotion || isTv) return null;

  return (
    <>
      {enabled && <SnowCanvas />}
      <button
        type="button"
        className={`cv-snow-toggle ${enabled ? "on" : ""}`}
        aria-pressed={enabled}
        onClick={() => setPreferences({ snow: !enabled })}
        title={enabled ? "Turn snow off" : "Turn snow on"}
      >
        <Snowflake size={16} aria-hidden="true" />
        <span>{enabled ? "Snow on" : "Snow off"}</span>
      </button>
    </>
  );
}
