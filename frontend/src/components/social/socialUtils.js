import { shareLink } from "../../utils/shareCodec";

/** Share via native sheet / clipboard and toast the outcome. */
export async function shareWithToast(showToast, payload) {
  const result = await shareLink(payload);
  if (result === "copied") showToast("Link copied", { type: "success" });
  else if (result === "shared") showToast("Shared", { type: "success" });
  else showToast("Couldn't share", { type: "info" });
  return result;
}

/** Link to the details page for a TMDB id + media type. */
export function titleHref(id, mediaType) {
  return `/movie/${id}${mediaType === "tv" ? "?type=tv" : ""}`;
}

/**
 * Ids of titles the user has "seen": anything in the watch log, history entries that are
 * completed / >=85% / have watched episodes, and anything rated.
 */
export function buildSeenIdSet({ watchLog = [], history = [], ratings = {} } = {}) {
  const seen = new Set();
  for (const event of Array.isArray(watchLog) ? watchLog : []) {
    if (event?.id) seen.add(String(event.id));
  }
  for (const item of Array.isArray(history) ? history : []) {
    if (!item) continue;
    const id = String(item.tmdbId || item.id || "");
    if (!id) continue;
    const watchedEpisodes = Array.isArray(item.watchedEpisodes) ? item.watchedEpisodes.length : 0;
    if (item.completed || Number(item.progressPercent) >= 85 || watchedEpisodes > 0) seen.add(id);
  }
  for (const id of Object.keys(ratings || {})) seen.add(String(id));
  return seen;
}

/** Stable anonymous voter identity for watch parties. */
const VOTER_KEY = "cineverse.voter.v1";
const VOTER_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

function randomId() {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

export function readVoter() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(VOTER_KEY) || "null");
    if (saved && VOTER_ID_RE.test(String(saved.id || ""))) {
      return { id: saved.id, name: String(saved.name || "").slice(0, 40) };
    }
  } catch {
    /* ignore */
  }
  const voter = { id: randomId(), name: "" };
  writeVoter(voter);
  return voter;
}

export function writeVoter(voter) {
  try {
    window.localStorage.setItem(VOTER_KEY, JSON.stringify(voter));
  } catch {
    /* ignore */
  }
}

/** Parties created in this browser: [{ id, hostKey, title, createdAt }], newest first. */
const PARTIES_KEY = "cineverse.parties.v1";

export function readSavedParties() {
  try {
    const list = JSON.parse(window.localStorage.getItem(PARTIES_KEY) || "[]");
    return Array.isArray(list) ? list.filter((p) => p && p.id) : [];
  } catch {
    return [];
  }
}

export function saveParty(entry) {
  const next = [entry, ...readSavedParties().filter((p) => p.id !== entry.id)].slice(0, 20);
  try {
    window.localStorage.setItem(PARTIES_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}
