import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { isTv } from "./tvMode";

/* Remote-control (D-pad) navigation: arrows move focus, OK activates, Back goes back. */

const FOCUSABLE =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"]';
const LAYERS =
  '.cvf-modal, .cv-spotlight-modal, .cv-list-picker-modal, .movie-modal, .cine-audiosub-modal, .trailer-modal, [aria-modal="true"], .player-overlay, .cvf-profile-menu';
const PINNED = ".navbar, .framex-bottom-nav, .details-header";
const ARROWS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
// Pages that already use some arrows themselves
const OWNED_KEYS = {
  "/reels": ["ArrowUp", "ArrowDown"],
  "/movie-reels": ["ArrowUp", "ArrowDown"],
  "/swipe": ["ArrowUp", "ArrowLeft", "ArrowRight"],
};
const FIRST_FOCUS = [
  ".hero-btn-play",
  ".details-btn-watch",
  ".movie-card",
  "main button, main a[href], main select",
  ".nav-link",
];
const isShown = (element) => {
  if (element.disabled || element.closest('[aria-hidden="true"], [inert], .hero-slideshow-indicators')) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;
  const style = window.getComputedStyle(element);
  return style.visibility !== "hidden" && style.display !== "none" && style.pointerEvents !== "none";
};

// The top-most open dialog or menu traps the focus
function currentScope() {
  const layers = [...document.querySelectorAll(LAYERS)].filter((layer) => {
    const rect = layer.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && window.getComputedStyle(layer).visibility !== "hidden";
  });
  return layers[layers.length - 1] || document.body;
}

// Page coordinates. Pinned bars are treated as sitting at the top of the page,
// so "up" only reaches them once nothing else is above.
function box(element) {
  const rect = element.getBoundingClientRect();
  const offset = element.closest(PINNED) ? 0 : window.scrollY;
  return {
    left: rect.left,
    right: rect.right,
    top: rect.top + offset,
    bottom: rect.bottom + offset,
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2 + offset,
  };
}

// Clickable cards with their own small buttons inside (episodes, followed actors)
const CARD = '[role="button"]';
const cardOf = (element) => element.parentElement?.closest(CARD);

function findNext(start, direction) {
  // Up and down move card to card; Right steps into a card's button, Left steps out
  let current = start;
  const card = cardOf(start);
  if (card) {
    if (direction === "left") return card;
    current = card;
  } else if (direction === "right" && start.matches(CARD)) {
    const action = [...start.querySelectorAll(FOCUSABLE)].find(isShown);
    if (action) return action;
  }
  const from = box(current);
  const vertical = direction === "up" || direction === "down";
  const sign = direction === "down" || direction === "right" ? 1 : -1;
  const ranked = [];

  for (const element of currentScope().querySelectorAll(FOCUSABLE)) {
    if (element === current || element.contains(current) || current.contains(element) || cardOf(element)) continue;
    const to = box(element);
    let score;
    if (vertical) {
      if ((to.y - from.y) * sign <= 4) continue;
      const gap = Math.max(0, sign > 0 ? to.top - from.bottom : from.top - to.bottom);
      if (gap === 0 && (sign > 0 ? to.top <= from.top + 4 : to.bottom >= from.bottom - 4)) continue;
      const aside = Math.max(0, to.left - from.x, from.x - to.right);
      score = gap * 12 + aside + Math.abs(to.x - from.x) * 0.05;
    } else {
      if ((to.x - from.x) * sign <= 4) continue;
      // Left and right stay on the same row
      if (Math.min(to.bottom, from.bottom) - Math.max(to.top, from.top) <= 4) continue;
      score = Math.abs(to.x - from.x) + Math.abs(to.y - from.y) * 2;
    }
    ranked.push({ element, score });
  }

  ranked.sort((a, b) => a.score - b.score);
  return ranked.find(({ element }) => isShown(element))?.element || null;
}

function focusAndReveal(element, instant) {
  element.focus({ preventScroll: true });
  const behavior = instant ? "auto" : "smooth";
  const pinned = element.closest(PINNED);
  if (pinned) {
    window.scrollTo({ top: 0, behavior });
    return;
  }
  const rect = element.getBoundingClientRect();
  const nearTop = rect.bottom + window.scrollY < window.innerHeight * 0.92;
  element.scrollIntoView({ block: nearTop ? "nearest" : "center", inline: "center", behavior });
  if (nearTop && currentScope() === document.body) window.scrollTo({ top: 0, behavior });
}

function firstTarget() {
  const scope = currentScope();
  for (const selector of FIRST_FOCUS) {
    const match = [...scope.querySelectorAll(selector)].find(isShown);
    if (match) return match;
  }
  return [...scope.querySelectorAll(FOCUSABLE)].find(isShown) || null;
}

const isTextField = (element) =>
  element.tagName === "TEXTAREA" ||
  (element.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range"].includes(element.type));

let opener = null; // where the focus was before a dialog or menu opened

function goBack(event) {
  if (currentScope() !== document.body) {
    event.preventDefault();
    const close = currentScope().querySelector('[title="Close player"], [aria-label^="Close"], [aria-label="Skip setup"]');
    if (close) close.click();
    else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    window.setTimeout(() => {
      if (document.activeElement === document.body && opener?.isConnected) focusAndReveal(opener);
    }, 120);
  } else if (window.location.pathname !== "/") {
    event.preventDefault();
    window.history.back();
  }
  // On the home page the TV handles Back itself, so it can leave the site
}

function onKeyDown(event) {
  const active = document.activeElement;
  const field = active && active !== document.body && isTextField(active);

  const isBack =
    event.keyCode === 10009 || // Samsung
    event.keyCode === 461 || // LG
    event.key === "GoBack" ||
    event.key === "BrowserBack" ||
    (event.key === "Backspace" && !field);
  if (isBack) {
    goBack(event);
    return;
  }

  if (event.key === "Enter" && active && active !== document.body) {
    if (currentScope() === document.body) opener = active;
    window.setTimeout(() => {
      const focused = document.activeElement;
      if (focused !== active || !focused.isConnected) return;
      const rect = focused.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) focusAndReveal(focused);
    }, 600);
  }

  const direction = ARROWS[event.key];
  if (!direction || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (OWNED_KEYS[window.location.pathname]?.includes(event.key)) return;

  if (field) {
    const caret = active.selectionStart;
    if (direction === "left" && caret > 0) return;
    if (direction === "right" && caret !== null && caret < active.value.length) return;
  }

  event.preventDefault();
  const scope = currentScope();
  if (!active || active === document.body || !scope.contains(active) || !isShown(active)) {
    const first = firstTarget();
    if (first) focusAndReveal(first);
    return;
  }

  const next = findNext(active, direction);
  if (next) focusAndReveal(next, event.repeat);
  else if (direction === "up" || direction === "down") {
    // Nothing focusable further on: keep scrolling so text-only sections can be read
    window.scrollBy({ top: (direction === "down" ? 1 : -1) * window.innerHeight * 0.5, behavior: "smooth" });
  }
}

const memory = new Map(); // where the focus was on each page

const describe = (element) => element.getAttribute("aria-label") || element.textContent.trim().slice(0, 60);

export default function TvNavigation() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!isTv) return undefined;
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Give each page a starting focus, and return to the same card after Back
  useEffect(() => {
    if (!isTv) return undefined;
    const saved = memory.get(pathname);
    let tries = 0;
    let timer = 0;
    let placed = null;

    // Keep trying while the page loads (splash screens and skeletons get replaced),
    // but stop for good as soon as the viewer presses a button.
    const stop = () => window.clearTimeout(timer);
    const place = () => {
      tries += 1;
      const active = document.activeElement;
      const lost = !active || active === document.body || !active.isConnected || active.closest(PINNED);
      // Upgrade from a stand-in once the page's real main button appears
      const upgrade = placed && active === placed && !placed.matches(FIRST_FOCUS.slice(0, 3).join(","));
      if (lost || upgrade) {
        const again =
          saved && [...document.querySelectorAll(FOCUSABLE)].filter((el) => describe(el) === saved.label)[saved.index];
        const target = again && isShown(again) ? again : !saved || tries > 12 ? firstTarget() : null;
        if (target && target !== active && !target.closest(PINNED)) {
          placed = target;
          focusAndReveal(target, true);
          if (target === again) return;
        }
      }
      if (tries < 120) timer = window.setTimeout(place, 250); // slow TVs can take 30s
    };
    timer = window.setTimeout(place, 300);
    document.addEventListener("keydown", stop, { once: true, capture: true });
    const remember = (event) => {
      const element = event.target;
      if (element.closest?.(PINNED) || window.location.pathname !== pathname) return;
      const label = describe(element);
      const index = [...document.querySelectorAll(FOCUSABLE)].filter((el) => describe(el) === label).indexOf(element);
      memory.set(pathname, { label, index: Math.max(0, index) });
    };
    document.addEventListener("focusin", remember);
    return () => {
      stop();
      document.removeEventListener("keydown", stop, { capture: true });
      document.removeEventListener("focusin", remember);
    };
  }, [pathname]);

  return null;
}
