/**
 * TV mode. Decided once, before React renders.
 * Stored separately from preferences so it never syncs from a TV to a phone.
 * Force it with ?tv=1, turn it off with ?tv=0, or choose in Settings.
 */
const KEY = "cineverse.tv";

const TV_USER_AGENT =
  /SMART-?TV|Tizen|Web0S|NetCast|HbbTV|Android ?TV|Google ?TV|BRAVIA|CrKey|AppleTV|Roku|VIDAA|NetTV|Viera|\bAFT[A-Z]{1,4}\b|PlayStation|Xbox|\bTV\b/i;

export function getTvSetting() {
  try {
    return window.localStorage.getItem(KEY) || "auto";
  } catch {
    return "auto";
  }
}

export function setTvSetting(value) {
  try {
    if (value === "auto") window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
  } catch {
    /* private mode: the setting lasts until reload */
  }
}

function detect() {
  const param = new URLSearchParams(window.location.search).get("tv");
  if (param === "1") setTvSetting("on");
  if (param === "0") setTvSetting("off");
  const setting = getTvSetting();
  if (setting === "on" || param === "1") return true;
  if (setting === "off" || param === "0") return false;
  return TV_USER_AGENT.test(window.navigator.userAgent);
}

export const isTv = typeof window !== "undefined" && detect();

export function initTvMode() {
  if (isTv) document.documentElement.dataset.tv = "true";
}

/** TVs can't afford to decode 4K backdrops; 1280px looks the same from the sofa. */
export function tvImage(url) {
  return isTv && url ? String(url).replace("/t/p/original/", "/t/p/w1280/") : url;
}
