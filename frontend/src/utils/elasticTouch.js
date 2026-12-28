/**
 * ColorOS 17 style elastic buttons for touch screens: press to squish, drag to stretch
 * toward the finger, release to spring back.
 *
 * Uses the individual `scale` / `translate` properties so it never fights the
 * `transform` rules buttons already have.
 */

const TARGETS = 'button, a.cvf-btn, a.btn-primary, a.btn-secondary, [role="tab"]';
const MAX_WIDTH = 360; // bigger "buttons" are really cards, leave them alone
const MAX_HEIGHT = 96;

// Grows quickly at first, then resists, like pulling on rubber (-1..1)
const rubber = (distance) => Math.sign(distance) * (1 - Math.exp(-Math.abs(distance) / 70));

function motionReduced() {
  const setting = document.documentElement.dataset.motion;
  if (setting === "reduce") return true;
  if (setting === "full") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function measure(element, pull, press) {
  const { width, height } = element.getBoundingClientRect();
  return { element, width: width || 1, height: height || 1, pull, press };
}

function stretch({ element, width, height, pull, press }, dx, dy) {
  const x = rubber(dx);
  const y = rubber(dy);
  const growX = Math.min(0.3, (pull * Math.abs(x)) / width);
  const growY = Math.min(0.3, (pull * Math.abs(y)) / height);
  // Stretching one way thins the other, so the shape feels like it keeps its volume
  element.style.scale = `${press + growX - growY * 0.3} ${press + growY - growX * 0.3}`;
  element.style.translate = `${x * pull * 0.4}px ${y * pull * 0.4}px`;
}

function release({ element }) {
  const scale = element.style.scale || "1";
  const translate = element.style.translate || "0px";
  element.style.scale = "";
  element.style.translate = "";
  element.animate?.(
    [
      { scale, translate },
      { scale: "1.08 0.93", translate: "0px", offset: 0.35 },
      { scale: "0.97 1.03", translate: "0px", offset: 0.6 },
      { scale: "1.012 0.99", translate: "0px", offset: 0.8 },
      { scale: "1", translate: "0px" },
    ],
    { duration: 520, easing: "ease-out" }
  );
}

export function startElasticTouch() {
  let active = null;

  const onDown = (event) => {
    if (active || event.pointerType === "mouse" || motionReduced()) return;
    const button = event.target.closest?.(TARGETS);
    if (!button || button.disabled) return;
    const rect = button.getBoundingClientRect();
    if (rect.width > MAX_WIDTH || rect.height > MAX_HEIGHT) return;

    const parts = [measure(button, 24, 0.93)];
    // The floating bottom bar stretches a little along with the tab being dragged
    const bar = button.closest(".framex-bottom-nav");
    if (bar) parts.push(measure(bar, 14, 1));

    active = { id: event.pointerId, x: event.clientX, y: event.clientY, parts };
    parts.forEach((part) => stretch(part, 0, 0));
  };

  const onMove = (event) => {
    if (!active || event.pointerId !== active.id) return;
    active.parts.forEach((part) => stretch(part, event.clientX - active.x, event.clientY - active.y));
  };

  // pointercancel fires when the browser takes the gesture over to scroll
  const onEnd = (event) => {
    if (!active || event.pointerId !== active.id) return;
    active.parts.forEach(release);
    active = null;
  };

  const options = { passive: true };
  document.addEventListener("pointerdown", onDown, options);
  document.addEventListener("pointermove", onMove, options);
  document.addEventListener("pointerup", onEnd, options);
  document.addEventListener("pointercancel", onEnd, options);
  return () => {
    active?.parts.forEach(release);
    active = null;
    document.removeEventListener("pointerdown", onDown);
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onEnd);
    document.removeEventListener("pointercancel", onEnd);
  };
}
