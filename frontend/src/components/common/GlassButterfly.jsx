import { useEffect, useId, useRef } from "react";

/* ---------- Geometry (right side; the left side is mirrored) ---------- */

const FOREWING =
  "M224 158 C236 112 278 46 348 26 C394 13 426 30 419 72 C412 114 378 142 330 156 C292 167 248 169 224 165 Z";
const HINDWING =
  "M224 168 C264 162 332 170 358 200 C380 228 364 266 328 281 C306 290 302 314 284 320 C268 323 267 304 255 286 C236 254 226 212 224 168 Z";

const WINGS = {
  fore: {
    outline: FOREWING,
    panes: [
      "M250 145 C270 102 312 62 362 45 C394 36 406 50 398 70 C386 100 340 124 250 145 Z",
      "M256 157 C298 141 352 128 392 106 C386 130 352 148 316 154 C292 159 272 160 256 157 Z",
    ],
    veins: "M230 158 C272 108 330 62 404 40 M232 160 C288 132 352 108 412 78 M232 162 C282 158 330 150 374 138",
    shine: "M246 122 C270 80 312 46 366 34",
    spot: { cx: 372, cy: 58, rx: 40, ry: 24 },
    beads: [[398, 52, 3.4], [384, 92, 2.2]],
  },
  hind: {
    outline: HINDWING,
    panes: [
      "M242 180 C280 176 326 186 342 210 C354 234 336 256 308 262 C282 264 258 226 242 180 Z",
    ],
    veins: "M230 174 C272 190 316 212 350 236 M229 176 C258 212 288 250 312 276 M228 178 C244 220 262 270 282 308",
    shine: "M262 172 C310 170 348 190 362 222",
    spot: { cx: 322, cy: 248, rx: 30, ry: 22 },
    beads: [[284, 309, 3], [340, 254, 2.2]],
  },
};

/* One pane of glass: faint body, lit inner edge, colour-split rim and a reflection */
function Wing({ kind, side, id }) {
  const { outline, panes, veins, shine, spot, beads } = WINGS[kind];
  const u = (name) => `${id}-${name}`;
  return (
    <svg className="bf-wing-svg" viewBox="0 0 440 340" fill="none" aria-hidden="true">
      <defs>
        <clipPath id={u("clip")}>
          <path d={outline} />
        </clipPath>
        <radialGradient id={u("body")} gradientUnits="userSpaceOnUse" cx="224" cy="165" r="205">
          <stop offset="0" stopColor="#7dd3fc" stopOpacity="0.46" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.07" />
          <stop offset="0.8" stopColor="#5eead4" stopOpacity="0.16" />
          <stop offset="1" stopColor="#e0f2fe" stopOpacity="0.4" />
        </radialGradient>
        <linearGradient id={u("tint")} gradientUnits="userSpaceOnUse" x1="224" y1="30" x2="420" y2="300">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0.34" />
          <stop offset="0.45" stopColor="#3b82f6" stopOpacity="0.16" />
          <stop offset="0.75" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#fdba74" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={u("rim")} gradientUnits="userSpaceOnUse" x1="224" y1="20" x2="430" y2="310">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#bae6fd" stopOpacity="0.75" />
          <stop offset="0.65" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.95" />
        </linearGradient>
        <radialGradient id={u("spot")}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="0.5" stopColor="#a5f3fc" stopOpacity="0.2" />
          <stop offset="1" stopColor="#a5f3fc" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g transform={side === "left" ? "translate(440 0) scale(-1 1)" : undefined}>
        <path d={outline} fill={`url(#${u("body")})`} />
        <path d={outline} fill={`url(#${u("tint")})`} />
        <g clipPath={`url(#${u("clip")})`}>
          {/* Thickness: light gathering along the inside of the edge */}
          <path d={outline} stroke="#dff6ff" strokeWidth="30" opacity="0.13" />
          <path d={outline} stroke="#dff6ff" strokeWidth="18" opacity="0.16" />
          <path d={outline} stroke="#dff6ff" strokeWidth="8" opacity="0.2" />
          <ellipse {...spot} fill={`url(#${u("spot")})`} />
          <path d={shine} stroke="#ffffff" strokeWidth="10" strokeLinecap="round" opacity="0.2" />
          <path d={shine} stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.3" />
        </g>
        {panes.map((pane) => (
          <path key={pane} d={pane} fill="#ffffff" fillOpacity="0.055" stroke={`url(#${u("rim")})`} strokeWidth="0.9" />
        ))}
        <path d={veins} stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" strokeLinecap="round" />
        {/* Dispersion: a cool and a warm ghost either side of the rim */}
        <path d={outline} stroke="#22d3ee" strokeWidth="2.2" opacity="0.75" transform="translate(-1.8 -1.2)" />
        <path d={outline} stroke="#fb923c" strokeWidth="2.2" opacity="0.55" transform="translate(1.8 1.4)" />
        <path d={outline} stroke={`url(#${u("rim")})`} strokeWidth="1.8" strokeLinejoin="round" />
        <path d={shine} stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.95" />
        {beads.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#ffffff" opacity="0.9" />
        ))}
      </g>
    </svg>
  );
}

function Body({ id }) {
  const glass = `url(#${id}-glass)`;
  return (
    <svg className="bf-body-svg" viewBox="0 0 440 340" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e0f2fe" stopOpacity="0.85" />
          <stop offset="0.3" stopColor="#38bdf8" stopOpacity="0.3" />
          <stop offset="0.7" stopColor="#0f2a3f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#bae6fd" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <path d="M217 120 C208 92 196 76 176 66 M223 120 C232 92 244 76 264 66" stroke="#dff6ff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
      <circle cx="175" cy="65" r="4.2" fill={glass} stroke="#ffffff" strokeWidth="1" />
      <circle cx="265" cy="65" r="4.2" fill={glass} stroke="#ffffff" strokeWidth="1" />
      <ellipse cx="220" cy="129" rx="10" ry="11" fill={glass} stroke="#eaf9ff" strokeWidth="1.1" />
      <ellipse cx="220" cy="160" rx="11.5" ry="23" fill={glass} stroke="#eaf9ff" strokeWidth="1.1" />
      <path d="M210 182 C208 214 214 246 220 262 C226 246 232 214 230 182 C226 188 214 188 210 182 Z" fill={glass} stroke="#eaf9ff" strokeWidth="1.1" />
      <path d="M212 200 Q220 205 228 200 M213 218 Q220 223 227 218 M215 235 Q220 239 225 235" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
      <path d="M215 122 Q217 119 221 120 M214 146 C212 154 212 166 214 174 M214 194 C213 208 215 226 218 240" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

/* ---------- Motion ---------- */

// time (s), x (vw), y (vh), scale, roll (deg), opacity
const FLIGHT = [
  [0.0, 0, 46, 0.56, -5, 0],
  [0.42, -2.5, 12, 0.9, 5, 1],
  [0.95, 0.5, 0, 1.04, -3, 1],
  [1.34, 1.5, -6, 1.0, 4, 1],
  [1.85, 9, -34, 0.74, 13, 0.95],
  [2.45, 24, -74, 0.42, 21, 0],
];

// Smooth curve through the flight points (Catmull-Rom), so there are no corners between keyframes
function sample(time, column) {
  const last = FLIGHT.length - 1;
  if (time >= FLIGHT[last][0]) return FLIGHT[last][column];
  let i = 0;
  while (time > FLIGHT[i + 1][0]) i += 1;
  const p0 = FLIGHT[Math.max(0, i - 1)][column];
  const p1 = FLIGHT[i][column];
  const p2 = FLIGHT[i + 1][column];
  const p3 = FLIGHT[Math.min(last, i + 2)][column];
  const t = (time - FLIGHT[i][0]) / (FLIGHT[i + 1][0] - FLIGHT[i][0]);
  return (
    0.5 *
    (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  );
}

// Wingbeats per second: climbing, gliding at the centre, then pushing away
function beatRate(time) {
  if (time < 0.7) return 3.4;
  if (time < 1.3) return 2.1;
  return 4.2;
}

// 0 = wings flat, 1 = wings raised. The downstroke is quicker than the recovery.
function stroke(phase) {
  const p = ((phase % 1) + 1) % 1;
  return p < 0.4 ? 0.5 + 0.5 * Math.cos((p / 0.4) * Math.PI) : 0.5 - 0.5 * Math.cos(((p - 0.4) / 0.6) * Math.PI);
}

// Work the whole flight out once, as keyframes. The browser then plays them on its
// compositor thread, so they stay smooth while the page underneath is still loading.
function buildKeyframes() {
  const duration = FLIGHT[FLIGHT.length - 1][0];
  const steps = Math.round(duration * 60);
  const tracks = { flight: [], foreLeft: [], foreRight: [], hindLeft: [], hindRight: [] };
  let phase = 0;

  for (let i = 0; i <= steps; i += 1) {
    const time = (i / steps) * duration;
    if (i) phase += beatRate(time) * (duration / steps);

    // The body lifts a little on each downstroke
    const bob = Math.sin(phase * Math.PI * 2) * 7;
    tracks.flight.push({
      opacity: Math.max(0, Math.min(1, sample(time, 5))),
      transform:
        `translate3d(${sample(time, 1).toFixed(2)}vw, calc(${sample(time, 2).toFixed(2)}vh + ${bob.toFixed(1)}px), 0) ` +
        `scale(${sample(time, 3).toFixed(3)}) rotate(${sample(time, 4).toFixed(2)}deg)`,
    });

    const lag = stroke(phase - 0.08); // hindwings follow a beat behind
    const fore = (6 + stroke(phase) * 62).toFixed(1);
    const hind = (8 + lag * 54).toFixed(1);
    const twist = (lag * 3).toFixed(1);
    tracks.foreLeft.push({ transform: `rotateY(${fore}deg)` });
    tracks.foreRight.push({ transform: `rotateY(-${fore}deg)` });
    tracks.hindLeft.push({ transform: `rotateY(${hind}deg) rotateZ(${twist}deg)` });
    tracks.hindRight.push({ transform: `rotateY(-${hind}deg) rotateZ(-${twist}deg)` });
  }

  return { tracks, duration: duration * 1000 };
}

export default function GlassButterfly() {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const flightRef = useRef(null);
  const wingRefs = useRef({});

  useEffect(() => {
    const flight = flightRef.current;
    const reduced =
      document.documentElement.dataset.motion === "reduce" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (!flight?.animate || reduced) return undefined;

    const { tracks, duration } = buildKeyframes();
    const elements = { flight, ...wingRefs.current };
    const animations = Object.entries(tracks)
      .filter(([key]) => elements[key])
      .map(([key, frames]) => elements[key].animate(frames, { duration, fill: "forwards" }));
    return () => animations.forEach((animation) => animation.cancel());
  }, []);

  const wing = (key, kind, side) => (
    <div className="bf-wing-wrap" ref={(node) => (wingRefs.current[key] = node)}>
      <Wing kind={kind} side={side} id={`${id}-${key}`} />
    </div>
  );

  return (
    <div className="bf-flight-path" ref={flightRef} aria-hidden="true">
      <div className="bf-butterfly-3d">
        {wing("hindLeft", "hind", "left")}
        {wing("hindRight", "hind", "right")}
        {wing("foreLeft", "fore", "left")}
        {wing("foreRight", "fore", "right")}
        <Body id={`${id}-body`} />
      </div>
    </div>
  );
}
