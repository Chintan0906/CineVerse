import { API_BASE_URL } from "./apiBase";
import { normalizeTMDBMovie } from "./movieService";

export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
export { normalizeTMDBMovie };

const memoryCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

export function tmdbImage(path, size = "w500") {
  if (!path) return "";
  if (String(path).startsWith("http")) return path;
  return `${TMDB_IMAGE_BASE}/${size}${path.startsWith("/") ? "" : "/"}${path}`;
}

/**
 * GET any TMDB v3 path through the backend proxy (API key stays server-side).
 * tmdbGet("discover/movie", { with_genres: "28,12", page: 2 })
 */
export async function tmdbGet(path, params = {}, { signal, timeoutMs = 8000, cache = true } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    query.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
  const url = `${API_BASE_URL}/tmdb/${String(path).replace(/^\/+/, "")}${query.toString() ? `?${query}` : ""}`;

  const hit = cache ? memoryCache.get(url) : null;
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.status_message || data.message || `TMDB request failed (${response.status})`);
    if (cache) {
      memoryCache.set(url, { ts: Date.now(), data });
      if (memoryCache.size > 300) memoryCache.delete(memoryCache.keys().next().value);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch one discover/search page and return normalized cards. */
export async function tmdbList(path, params = {}, { isTv = false, ...options } = {}) {
  const data = await tmdbGet(path, params, options);
  const results = Array.isArray(data?.results) ? data.results : [];
  return {
    page: Number(data?.page) || 1,
    totalPages: Number(data?.total_pages) || 1,
    totalResults: Number(data?.total_results) || results.length,
    items: results
      .filter((item) => item && item.id && item.media_type !== "person")
      .map((item) => normalizeTMDBMovie(item, isTv || item.media_type === "tv"))
      .filter(Boolean),
  };
}

/** Run async tasks with a concurrency cap (keeps the TMDB proxy from being flooded). */
export async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      try {
        results[current] = await task(items[current], current);
      } catch {
        results[current] = null;
      }
    }
  });
  await Promise.all(workers);
  return results;
}
