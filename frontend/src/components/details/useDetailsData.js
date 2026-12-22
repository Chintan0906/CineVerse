import { useEffect, useState } from "react";
import { tmdbGet } from "../../services/tmdbClient";
import { apiFetch } from "../../services/apiBase";

/**
 * Small keyed async loader. State is only written from async callbacks, and
 * "loading" is derived by comparing the stored key with the current one, so a
 * key change never shows stale data.
 */
function useKeyedRequest(key, loader) {
  const [state, setState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!key) return undefined;
    const controller = new AbortController();
    let active = true;
    loader(controller.signal)
      .then((data) => {
        if (active) setState({ key, data, error: null });
      })
      .catch((error) => {
        if (active && error?.name !== "AbortError") setState({ key, data: null, error });
      });
    return () => {
      active = false;
      controller.abort();
    };
    // loader is recreated every render; the key fully describes the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!key) return { data: null, error: null, loading: false };
  if (state.key !== key) return { data: null, error: null, loading: true };
  return { data: state.data, error: state.error, loading: false };
}

const EMPTY_FACTS = {
  imdbRating: "",
  imdbVotes: "",
  metascore: "",
  rottenTomatoes: "",
  rated: "",
  awards: "",
  boxOffice: "",
  director: "",
  writer: "",
  country: "",
  language: "",
  released: "",
};

function clean(value) {
  const text = String(value ?? "").trim();
  return text && text !== "N/A" ? text : "";
}

/** OMDb-backed facts for a title (ratings, awards, box office, credits). */
// The backend details payload often has no IMDb ID, so fall back to TMDB's external_ids lookup.
export function useTitleFacts(imdbId, type, tmdbId) {
  const directId = /^tt\d+$/.test(String(imdbId || "")) ? String(imdbId) : null;
  const key =
    directId || (tmdbId && (type === "movie" || type === "tv") ? `tmdb:${type}/${tmdbId}` : null);
  const { data, error, loading } = useKeyedRequest(key, async (signal) => {
    const resolvedId =
      directId || (await tmdbGet(`${type}/${tmdbId}/external_ids`, {}, { signal }))?.imdb_id;
    if (!/^tt\d+$/.test(String(resolvedId || ""))) return null;
    return apiFetch(`/movies/facts/${encodeURIComponent(resolvedId)}`, { signal }).then((res) => {
      const raw = res?.data || {};
      const facts = { ...EMPTY_FACTS };
      for (const field of Object.keys(EMPTY_FACTS)) facts[field] = clean(raw[field]);
      return facts;
    });
  });
  const hasAny = Boolean(data && Object.values(data).some(Boolean));
  return { facts: hasAny ? data : null, error, loading };
}

/** Raw TMDB details (release_date, next_episode_to_air, status...). Cached by tmdbClient. */
export function useTmdbRaw(type, id) {
  const key = id && (type === "movie" || type === "tv") ? `${type}/${id}` : null;
  return useKeyedRequest(key, (signal) => tmdbGet(key, {}, { signal }));
}

/** Watch providers for a title, all regions. */
export function useWatchProviders(type, id) {
  const key = id && (type === "movie" || type === "tv") ? `${type}/${id}/watch/providers` : null;
  return useKeyedRequest(key, (signal) => tmdbGet(key, {}, { signal }));
}
