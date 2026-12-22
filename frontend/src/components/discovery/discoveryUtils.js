import { normalizeTMDBMovie } from "../../services/tmdbClient";

/** True when the user (or OS) asked for reduced motion. The app-level "full" setting overrides the OS. */
export function prefersReducedMotion() {
  if (typeof document !== "undefined") {
    const setting = document.documentElement.dataset.motion;
    if (setting === "reduce") return true;
    if (setting === "full") return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Real release year from raw TMDB data (normalized `year` falls back to "2024"). */
export function rawYear(raw) {
  return String(raw?.release_date || raw?.first_air_date || "").slice(0, 4);
}

/** Normalize a raw TMDB result and keep the fields the discovery pages need. */
export function toCard(raw, isTv = false) {
  const item = normalizeTMDBMovie(raw, isTv);
  if (!item) return null;
  return {
    ...item,
    id: String(raw.id),
    year: rawYear(raw),
    rating: raw.vote_average > 0 ? Number(raw.vote_average).toFixed(1) : "",
    voteAverage: Number(raw.vote_average) || 0,
    voteCount: Number(raw.vote_count) || 0,
    releaseDate: raw.release_date || raw.first_air_date || "",
    posterPath: raw.poster_path || "",
    backdropPath: raw.backdrop_path || "",
    overview: raw.overview || "",
  };
}

/**
 * IDs the user has already dealt with.
 * includeSaved also excludes anything in any list.
 */
export function buildExclusionSet(library, { includeSaved = false } = {}) {
  const ids = new Set();
  for (const item of library.history || []) ids.add(String(item.tmdbId || item.id));
  for (const event of library.watchLog || []) ids.add(String(event.id || event.key));
  for (const item of library.skippedTitles || []) ids.add(String(item.id));
  for (const [id, entry] of Object.entries(library.ratings || {})) {
    const score = Number(entry?.score);
    if (score > 0 && score <= 2) ids.add(String(id));
  }
  if (includeSaved) {
    for (const list of library.lists || []) {
      for (const item of list.items || []) ids.add(String(item.tmdbId || item.id));
    }
    for (const item of library.watchlist || []) ids.add(String(item.tmdbId || item.id));
  }
  ids.delete("undefined");
  ids.delete("");
  return ids;
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatRuntime(minutes) {
  const value = Number(minutes) || 0;
  if (!value) return "";
  const h = Math.floor(value / 60);
  const m = value % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function detailsPath(item) {
  return item.mediaType === "tv" ? `/movie/${item.id}?type=tv` : `/movie/${item.id}`;
}
