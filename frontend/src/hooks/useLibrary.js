import { useCallback, useEffect, useState } from "react";
import { DEFAULT_WATCHLIST_FOLDERS } from "../data/curatedPlaylists";
import { DEFAULT_PROFILE_ID, getLibraryStorageKey, readProfiles } from "./usePreferences";

// Each local profile has its own library; the default profile keeps the original key
const STORAGE_KEY_FOR = () => getLibraryStorageKey();
const HISTORY_LIMIT = 150;
const CHANGE_EVENT = "cineverse:library-change";

function deriveUnionWatchlist(lists = []) {
  const map = new Map();
  for (const list of lists) {
    if (!Array.isArray(list?.items)) continue;
    for (const item of list.items) {
      if (!item || typeof item !== "object") continue;
      const id = String(item.tmdbId || item.id || "").trim();
      if (!id || map.has(id)) continue;
      map.set(id, { ...item, id, tmdbId: id });
    }
  }
  return Array.from(map.values());
}

function normalizeListsState(rawLists, legacyWatchlist = []) {
  const existingMap = new Map();
  const customLists = [];

  if (Array.isArray(rawLists)) {
    for (const raw of rawLists) {
      if (!raw || typeof raw !== "object" || !raw.id) continue;
      const cleanItems = Array.isArray(raw.items) ? raw.items.filter((x) => x && (x.tmdbId || x.id)) : [];
      const entry = {
        ...raw,
        id: String(raw.id),
        name: String(raw.name || "Custom List").trim() || "Custom List",
        description: String(raw.description || ""),
        accent: raw.accent || "#75e3cd",
        icon: raw.icon || "bookmark",
        items: cleanItems,
      };
      existingMap.set(entry.id, entry);
      if (!DEFAULT_WATCHLIST_FOLDERS.some((def) => def.id === entry.id)) {
        customLists.push(entry);
      }
    }
  }

  // Ensure seeded default folders exist cleanly on first load (custom lists follow or keep order)
  const seededDefaults = DEFAULT_WATCHLIST_FOLDERS.map((def) => {
    const existing = existingMap.get(def.id);
    if (existing) {
      return {
        ...def,
        ...existing,
        isSystem: Boolean(def.isSystem),
      };
    }
    return {
      ...def,
      createdAt: Date.now(),
      items: [],
    };
  });

  // Only recreate non-system default folders if user hasn't explicitly dismissed them before
  // On first migration (when rawLists is missing/empty), seed all defaults.
  const combined = Array.isArray(rawLists) && rawLists.length > 0
    ? [
        ...DEFAULT_WATCHLIST_FOLDERS.filter((def) => def.isSystem || existingMap.has(def.id)).map(
          (def) => existingMap.get(def.id) || { ...def, createdAt: Date.now(), items: [] }
        ),
        ...customLists,
      ]
    : seededDefaults;

  // Migrate any legacy flat watchlist items into Watch Later if they aren't already in any folder
  const unionIds = new Set(deriveUnionWatchlist(combined).map((item) => String(item.tmdbId || item.id)));
  const missingLegacy = (Array.isArray(legacyWatchlist) ? legacyWatchlist : []).filter((item) => {
    const id = String(item?.tmdbId || item?.id || "").trim();
    return /^\d+$/.test(id) && !unionIds.has(id);
  });

  if (missingLegacy.length > 0) {
    const watchLaterIdx = combined.findIndex((l) => l.id === "watch-later");
    if (watchLaterIdx >= 0) {
      combined[watchLaterIdx] = {
        ...combined[watchLaterIdx],
        items: [...missingLegacy, ...(combined[watchLaterIdx].items || [])],
      };
    }
  }

  return combined;
}

function deduplicateHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const map = new Map();
  const titleMap = new Set();
  // Sort by watchedAt descending so the newest/latest watched episode comes first
  const sorted = [...rawHistory].sort(
    (a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0)
  );
  for (const item of sorted) {
    if (!item || typeof item !== "object") continue;
    const id = String(item.tmdbId || item.id || "").trim();
    const titleKey = String(item.title || item.name || "").trim().toLowerCase();
    const key = id || titleKey;
    if (!key) continue;

    // Check both ID and normalized title to guarantee zero duplicates
    if (!map.has(key) && (!titleKey || !titleMap.has(titleKey))) {
      map.set(key, {
        ...item,
        id: id || item.id,
        tmdbId: id || item.tmdbId,
        key,
      });
      if (titleKey) titleMap.add(titleKey);
    }
  }
  return Array.from(map.values());
}

function readLibrary() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_FOR());
    const saved = JSON.parse(raw || "{}");
    const rawHistory = Array.isArray(saved.history) ? saved.history : [];
    const cleanHistory = deduplicateHistory(rawHistory);
    const legacyWatchlist = Array.isArray(saved.watchlist) ? saved.watchlist : [];
    const normalizedLists = normalizeListsState(saved.lists, legacyWatchlist);
    const unionWatchlist = deriveUnionWatchlist(normalizedLists);

    // Automatically sanitize/migrate lists or deduplicated history back to storage
    if (
      rawHistory.length !== cleanHistory.length ||
      !Array.isArray(saved.lists) ||
      saved.lists.length === 0
    ) {
      window.localStorage.setItem(
        STORAGE_KEY_FOR(),
        JSON.stringify({
          ...saved,
          watchlist: unionWatchlist,
          lists: normalizedLists,
          history: cleanHistory,
        })
      );
    }
    return {
      watchlist: unionWatchlist,
      lists: normalizedLists,
      history: cleanHistory,
      followedActors: Array.isArray(saved.followedActors) ? saved.followedActors : [],
      skippedTitles: Array.isArray(saved.skippedTitles) ? saved.skippedTitles : [],
      ratings: saved.ratings && typeof saved.ratings === "object" ? saved.ratings : {},
      reminders: Array.isArray(saved.reminders) ? saved.reminders : [],
      watchLog: Array.isArray(saved.watchLog) ? saved.watchLog : [],
      updatedAt: Number(saved.updatedAt) || 0,
    };
  } catch {
    const defaultLists = normalizeListsState(null, []);
    return {
      watchlist: [],
      lists: defaultLists,
      history: [],
      followedActors: [],
      skippedTitles: [],
      ratings: {},
      reminders: [],
      watchLog: [],
      updatedAt: 0,
    };
  }
}

/** Raw read used by cloud sync (any profile, no migrations). */
export function readLibraryForProfile(profileId) {
  try {
    return JSON.parse(window.localStorage.getItem(getLibraryStorageKey(profileId)) || "null");
  } catch {
    return null;
  }
}

/** Raw write used by cloud sync. Fires the change event so open pages refresh. */
export function writeLibraryForProfile(profileId, data) {
  try {
    window.localStorage.setItem(getLibraryStorageKey(profileId), JSON.stringify(data));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch (error) {
    console.error("Unable to save synced library:", error);
  }
}

export const LIBRARY_CHANGE_EVENT = CHANGE_EVENT;

const WATCH_LOG_LIMIT = 3000;

function parseDurationMinutes(media) {
  const direct = Number(media?.runtimeMinutes || media?.runtime) || 0;
  if (direct > 0) return direct;
  const match = String(media?.duration || "").match(/(?:(\d+)h)?\s*(?:(\d+)m)?/);
  const minutes = match ? (Number(match[1]) || 0) * 60 + (Number(match[2]) || 0) : 0;
  return minutes > 0 ? minutes : 0;
}

/**
 * Append-only "I watched this" log that powers profile stats and Wrapped.
 * key = movie id, or `${id}:S${season}E${episode}` for episodes. Each key is logged once.
 */
function addWatchEvent(log, snapshot, { season, episode, minutes, at = Date.now() } = {}) {
  const isEpisode = snapshot.mediaType === "tv" && season && episode;
  const key = isEpisode ? `${snapshot.id}:S${season}E${episode}` : snapshot.id;
  const list = Array.isArray(log) ? log : [];
  if (list.some((e) => e.key === key)) return list;
  const event = {
    key,
    id: snapshot.id,
    title: snapshot.title,
    mediaType: snapshot.mediaType,
    genres: snapshot.genres?.length ? snapshot.genres : snapshot.genre ? [snapshot.genre] : [],
    originalLanguage: snapshot.originalLanguage || "",
    poster: snapshot.poster || "",
    minutes: Math.max(0, Math.round(Number(minutes) || (isEpisode ? 45 : parseDurationMinutes(snapshot) || 120))),
    season: isEpisode ? Number(season) : undefined,
    episode: isEpisode ? Number(episode) : undefined,
    at,
  };
  return [event, ...list].slice(0, WATCH_LOG_LIMIT);
}

function removeWatchEvents(log, predicate) {
  return (Array.isArray(log) ? log : []).filter((e) => !predicate(e));
}

export function getClientProfileId() {
  try {
    const key = "cineverse.profile.id";
    let pid = window.localStorage.getItem(key);
    if (!pid) {
      pid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `cv-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, pid);
    }
    // Extra local profiles get their own anonymous recommendation identity
    const activeId = readProfiles().activeId;
    return activeId === DEFAULT_PROFILE_ID ? pid : `${pid}-${activeId}`.slice(0, 64);
  } catch {
    return "guest-default";
  }
}

function mediaSnapshot(media) {
  if (!media || typeof media !== "object") return null;
  const id = String(media.tmdbId || media.id || "").trim();
  if (!id) return null;

  return {
    id,
    tmdbId: id,
    title: media.title || media.name || "Untitled",
    poster: media.poster || "",
    backdrop: media.backdrop || media.poster || "",
    year: media.year || "",
    rating: media.rating || "",
    genre: media.genre || media.genres?.[0] || "",
    genres: Array.isArray(media.genres) ? media.genres : [],
    duration: media.duration || "",
    mediaType: media.mediaType === "tv" || media.isTV ? "tv" : "movie",
    isTV: media.mediaType === "tv" || Boolean(media.isTV),
    originalLanguage: media.originalLanguage || media.original_language || "",
    runtimeMinutes: Number(media.runtimeMinutes || media.runtime) || 0,
    season: media.season || 1,
    episode: media.episode || 1,
  };
}

function publishLibrary(library) {
  try {
    library.updatedAt = Date.now();
    window.localStorage.setItem(STORAGE_KEY_FOR(), JSON.stringify(library));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch (error) {
    console.error("Unable to save CineVerse library:", error);
  }
}

export function useLibrary() {
  const [library, setLibrary] = useState(readLibrary);

  useEffect(() => {
    const refresh = () => setLibrary(readLibrary());
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const update = useCallback((transform) => {
    const next = transform(readLibrary());
    publishLibrary(next);
    setLibrary(next);
  }, []);

  const toggleWatchlist = useCallback((mediaOrId) => {
    const media = mediaSnapshot(mediaOrId);
    const id = String(
      typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
    );
    if (!/^\d+$/.test(id)) return;

    update((current) => {
      const existsAnywhere = (current.lists || []).some((list) =>
        (list.items || []).some((item) => String(item.tmdbId || item.id) === id)
      );
      const snapshotItem = media || { id, tmdbId: id, title: "Saved title" };
      const nextLists = (current.lists || []).map((list) => {
        if (existsAnywhere) {
          return {
            ...list,
            items: (list.items || []).filter((saved) => String(saved.tmdbId || saved.id) !== id),
          };
        }
        if (list.id === "watch-later") {
          return {
            ...list,
            items: [snapshotItem, ...(list.items || [])],
          };
        }
        return list;
      });
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });
  }, [update]);

  const toggleItemInList = useCallback((listId, mediaOrId) => {
    const media = mediaSnapshot(mediaOrId);
    const id = String(
      typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
    );
    if (!listId || !/^\d+$/.test(id)) return false;

    let wasAdded = false;
    update((current) => {
      const snapshotItem = media || { id, tmdbId: id, title: "Saved title" };
      const nextLists = (current.lists || []).map((list) => {
        if (list.id !== String(listId)) return list;
        const alreadyInList = (list.items || []).some(
          (saved) => String(saved.tmdbId || saved.id) === id
        );
        wasAdded = !alreadyInList;
        return {
          ...list,
          items: alreadyInList
            ? (list.items || []).filter((saved) => String(saved.tmdbId || saved.id) !== id)
            : [snapshotItem, ...(list.items || [])],
        };
      });
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });
    return wasAdded;
  }, [update]);

  const createList = useCallback(({ name, description = "", accent = "#75e3cd", icon = "list", initialItem = null } = {}) => {
    const cleanName = String(name || "").trim();
    if (!cleanName) return null;

    const baseSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "custom-list";
    let created = null;

    update((current) => {
      const existingIds = new Set((current.lists || []).map((l) => l.id));
      let newId = baseSlug;
      let counter = 2;
      while (existingIds.has(newId)) {
        newId = `${baseSlug}-${counter++}`;
      }
      const initialSnapshot = initialItem ? mediaSnapshot(initialItem) : null;
      created = {
        id: newId,
        name: cleanName,
        description: String(description || "").trim(),
        accent: accent || "#75e3cd",
        icon: icon || "list",
        isDefault: false,
        isSystem: false,
        createdAt: Date.now(),
        items: initialSnapshot ? [initialSnapshot] : [],
      };
      const nextLists = [...(current.lists || []), created];
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });

    return created;
  }, [update]);

  const renameList = useCallback((listId, updates = {}) => {
    if (!listId) return;
    update((current) => {
      const nextLists = (current.lists || []).map((list) => {
        if (list.id !== String(listId)) return list;
        const nextName =
          typeof updates === "string"
            ? updates.trim()
            : typeof updates?.name === "string" && updates.name.trim()
            ? updates.name.trim()
            : list.name;
        return {
          ...list,
          name: nextName,
          description:
            typeof updates === "object" && typeof updates.description === "string"
              ? updates.description.trim()
              : list.description,
          accent:
            typeof updates === "object" && updates.accent
              ? updates.accent
              : list.accent,
        };
      });
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });
  }, [update]);

  const deleteList = useCallback((listId) => {
    if (!listId || String(listId) === "watch-later") return;
    update((current) => {
      const nextLists = (current.lists || []).filter(
        (list) => list.id !== String(listId) || list.isSystem
      );
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });
  }, [update]);

  const addItemsToList = useCallback((listId, items = []) => {
    if (!listId || !Array.isArray(items) || items.length === 0) return;
    update((current) => {
      const nextLists = (current.lists || []).map((list) => {
        if (list.id !== String(listId)) return list;
        const seen = new Set((list.items || []).map((i) => String(i.tmdbId || i.id)));
        const additions = [];
        for (const item of items) {
          const snap = mediaSnapshot(item);
          if (snap && !seen.has(snap.id)) {
            seen.add(snap.id);
            additions.push(snap);
          }
        }
        if (additions.length === 0) return list;
        return {
          ...list,
          items: [...additions, ...(list.items || [])],
        };
      });
      return {
        ...current,
        lists: nextLists,
        watchlist: deriveUnionWatchlist(nextLists),
      };
    });
  }, [update]);

  const getListsForItem = useCallback(
    (mediaOrId) => {
      const id = String(
        typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
      );
      if (!id) return [];
      return (library.lists || [])
        .filter((list) => (list.items || []).some((saved) => String(saved.tmdbId || saved.id) === id))
        .map((list) => list.id);
    },
    [library.lists]
  );

  const recordPlay = useCallback((media, episode = {}) => {
    const snapshot = mediaSnapshot(media);
    if (!snapshot) return;
    const mediaId = snapshot.id;
    const titleLower = String(snapshot.title || "").trim().toLowerCase();

    update((current) => {
      const existing = current.history.find(
        (item) =>
          String(item.tmdbId || item.id) === mediaId ||
          (titleLower && String(item.title || "").trim().toLowerCase() === titleLower)
      );
      const s = Number(episode.season || snapshot.season || existing?.season || 1);
      const e = Number(episode.episode || snapshot.episode || existing?.episode || 1);

      const nextItem = {
        ...existing,
        ...snapshot,
        ...episode,
        id: mediaId,
        tmdbId: mediaId,
        key: mediaId,
        season: s,
        episode: e,
        watchedEpisodes: Array.isArray(existing?.watchedEpisodes) ? existing.watchedEpisodes : [],
        watchedAt: Date.now(),
        currentTime: episode.resetProgress ? 0 : (existing?.currentTime || 0),
        durationSeconds: existing?.durationSeconds || 0,
        progressPercent: episode.resetProgress ? 0 : (existing?.progressPercent || 0),
        completed: episode.resetProgress ? false : Boolean(existing?.completed),
        removedFromContinue: false,
      };

      // Ensure single card per title - remove any other entries for this title or ID
      const remaining = current.history.filter(
        (item) =>
          String(item.tmdbId || item.id) !== mediaId &&
          (!titleLower || String(item.title || "").trim().toLowerCase() !== titleLower)
      );

      return {
        ...current,
        history: [nextItem, ...remaining]
          .sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0))
          .slice(0, HISTORY_LIMIT),
      };
    });
  }, [update]);

  const saveProgress = useCallback((media, currentTime, duration, episode = {}) => {
    const snapshot = mediaSnapshot(media);
    const watched = Number(currentTime);
    const total = Number(duration);
    if (!snapshot || !Number.isFinite(watched) || !Number.isFinite(total) || total <= 0) return;
    const mediaId = snapshot.id;
    const titleLower = String(snapshot.title || "").trim().toLowerCase();

    update((current) => {
      const existing = current.history.find(
        (item) =>
          String(item.tmdbId || item.id) === mediaId ||
          (titleLower && String(item.title || "").trim().toLowerCase() === titleLower)
      );
      const s = Number(episode.season || snapshot.season || existing?.season || 1);
      const e = Number(episode.episode || snapshot.episode || existing?.episode || 1);
      const progressPercent = Math.min(100, Math.round((watched / total) * 100));
      const epKey = `S${s}E${e}`;
      const prevWatched = Array.isArray(existing?.watchedEpisodes) ? existing.watchedEpisodes : [];
      const watchedEpisodes =
        progressPercent >= 85 && !prevWatched.includes(epKey)
          ? [...prevWatched, epKey]
          : prevWatched;

      const nextItem = {
        ...existing,
        ...snapshot,
        ...episode,
        id: mediaId,
        tmdbId: mediaId,
        key: mediaId,
        season: s,
        episode: e,
        watchedEpisodes,
        currentTime: watched,
        durationSeconds: total,
        progressPercent,
        completed: progressPercent >= 95,
        removedFromContinue: false,
        watchedAt: Date.now(),
      };

      // Ensure single card per title - remove any other entries for this title or ID
      const remaining = current.history.filter(
        (item) =>
          String(item.tmdbId || item.id) !== mediaId &&
          (!titleLower || String(item.title || "").trim().toLowerCase() !== titleLower)
      );

      const isTvItem = snapshot.mediaType === "tv";
      return {
        ...current,
        watchLog:
          progressPercent >= 85
            ? addWatchEvent(current.watchLog, snapshot, {
                season: isTvItem ? s : undefined,
                episode: isTvItem ? e : undefined,
                minutes: total / 60,
              })
            : current.watchLog,
        history: [nextItem, ...remaining]
          .sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0))
          .slice(0, HISTORY_LIMIT),
      };
    });
  }, [update]);

  const removeFromContinueWatching = useCallback((mediaOrId) => {
    const id = String(
      typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
    ).trim();
    const titleLower =
      typeof mediaOrId === "object" ? String(mediaOrId?.title || mediaOrId?.name || "").trim().toLowerCase() : "";
    if (!id && !titleLower) return;

    update((current) => ({
      ...current,
      history: (current.history || []).map((item) => {
        const matchesId = id && String(item.tmdbId || item.id) === id;
        const matchesTitle = titleLower && String(item.title || item.name || "").trim().toLowerCase() === titleLower;
        return matchesId || matchesTitle ? { ...item, removedFromContinue: true } : item;
      }),
    }));
  }, [update]);

  const restoreToContinueWatching = useCallback((mediaOrId) => {
    const id = String(
      typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
    ).trim();
    const titleLower =
      typeof mediaOrId === "object" ? String(mediaOrId?.title || mediaOrId?.name || "").trim().toLowerCase() : "";
    if (!id && !titleLower) return;

    update((current) => ({
      ...current,
      history: (current.history || []).map((item) => {
        const matchesId = id && String(item.tmdbId || item.id) === id;
        const matchesTitle = titleLower && String(item.title || item.name || "").trim().toLowerCase() === titleLower;
        return matchesId || matchesTitle ? { ...item, removedFromContinue: false } : item;
      }),
    }));
  }, [update]);

  const startOver = useCallback((mediaOrId, episode = {}) => {
    const snapshot = typeof mediaOrId === "object" ? mediaSnapshot(mediaOrId) : null;
    const id = String(
      snapshot?.id || (typeof mediaOrId === "string" || typeof mediaOrId === "number" ? mediaOrId : "")
    ).trim();
    const titleLower = String(snapshot?.title || "").trim().toLowerCase();
    if (!id && !titleLower) return;

    update((current) => {
      const existing = (current.history || []).find(
        (item) =>
          (id && String(item.tmdbId || item.id) === id) ||
          (titleLower && String(item.title || item.name || "").trim().toLowerCase() === titleLower)
      );
      if (!existing && !snapshot) return current;

      const s = Number(episode.season || snapshot?.season || existing?.season || 1);
      const e = Number(episode.episode || snapshot?.episode || existing?.episode || 1);
      const nextItem = {
        ...existing,
        ...snapshot,
        id: id || existing?.id,
        tmdbId: id || existing?.tmdbId,
        key: id || existing?.key,
        season: s,
        episode: e,
        currentTime: 0,
        progressPercent: 0,
        completed: false,
        removedFromContinue: false,
        watchedAt: Date.now(),
      };

      const remaining = (current.history || []).filter(
        (item) =>
          (!id || String(item.tmdbId || item.id) !== id) &&
          (!titleLower || String(item.title || item.name || "").trim().toLowerCase() !== titleLower)
      );

      return {
        ...current,
        history: [nextItem, ...remaining]
          .sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0))
          .slice(0, HISTORY_LIMIT),
      };
    });
  }, [update]);

  const clearHistory = useCallback(() => {
    update((current) => ({ ...current, history: [] }));
  }, [update]);

  const toggleFollowActor = useCallback((actor) => {
    const id = String(actor?.id || "").trim();
    if (!id) return;

    update((current) => {
      const list = Array.isArray(current.followedActors) ? current.followedActors : [];
      const exists = list.some((a) => String(a.id) === id);
      const snapshot = {
        id,
        name: actor.name || "Actor",
        profile: actor.profile || "",
        department: actor.knownForDepartment || actor.department || "Acting",
        followedAt: Date.now(),
      };
      return {
        ...current,
        followedActors: exists
          ? list.filter((a) => String(a.id) !== id)
          : [snapshot, ...list],
      };
    });
  }, [update]);

  const skipTitle = useCallback((media) => {
    const snap = mediaSnapshot(media);
    const id = String(snap?.id || (typeof media === "string" || typeof media === "number" ? media : "")).trim();
    if (!id) return;

    update((current) => {
      const list = Array.isArray(current.skippedTitles) ? current.skippedTitles : [];
      if (list.some((item) => String(item.id) === id)) return current;
      const entry = {
        id,
        title: snap?.title || media?.title || "",
        genres: snap?.genres || [],
        originalLanguage: snap?.originalLanguage || "",
        mediaType: snap?.mediaType || "movie",
        skippedAt: Date.now(),
      };
      return {
        ...current,
        skippedTitles: [entry, ...list].slice(0, 120),
      };
    });
  }, [update]);

  const unskipTitle = useCallback((mediaOrId) => {
    const id = String(
      typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || ""
    ).trim();
    if (!id) return;

    update((current) => ({
      ...current,
      skippedTitles: (current.skippedTitles || []).filter((item) => String(item.id) !== id),
    }));
  }, [update]);

  const rateTitle = useCallback((media, score) => {
    const snap = mediaSnapshot(media);
    if (!snap) return;
    const numericScore = Math.max(0, Math.min(5, Number(score) || 0));

    update((current) => {
      const prevRatings = current.ratings && typeof current.ratings === "object" ? current.ratings : {};
      const nextRatings = { ...prevRatings };
      let nextSkipped = Array.isArray(current.skippedTitles) ? [...current.skippedTitles] : [];

      if (numericScore === 0 || prevRatings[snap.id]?.score === numericScore) {
        // Keep a written review even when the score is cleared
        if (prevRatings[snap.id]?.review) {
          nextRatings[snap.id] = { ...prevRatings[snap.id], score: 0 };
        } else {
          delete nextRatings[snap.id];
        }
      } else {
        nextRatings[snap.id] = {
          ...prevRatings[snap.id],
          id: snap.id,
          poster: snap.poster,
          year: snap.year,
          score: numericScore,
          title: snap.title,
          genres: snap.genres,
          originalLanguage: snap.originalLanguage,
          mediaType: snap.mediaType,
          ratedAt: Date.now(),
        };
        if (numericScore <= 2 && !nextSkipped.some((s) => String(s.id) === snap.id)) {
          nextSkipped = [
            {
              id: snap.id,
              title: snap.title,
              genres: snap.genres,
              originalLanguage: snap.originalLanguage,
              mediaType: snap.mediaType,
              skippedAt: Date.now(),
            },
            ...nextSkipped,
          ].slice(0, 120);
        } else if (numericScore >= 4) {
          nextSkipped = nextSkipped.filter((s) => String(s.id) !== snap.id);
        }
      }

      return {
        ...current,
        ratings: nextRatings,
        skippedTitles: nextSkipped,
      };
    });
  }, [update]);

  /** Short written review (max 500 chars). Empty text removes it. */
  const setReview = useCallback((media, text) => {
    const snap = mediaSnapshot(media);
    if (!snap) return;
    const review = String(text || "").trim().slice(0, 500);
    update((current) => {
      const nextRatings = { ...(current.ratings || {}) };
      const prev = nextRatings[snap.id];
      if (!review && !(Number(prev?.score) > 0)) {
        delete nextRatings[snap.id];
      } else {
        nextRatings[snap.id] = {
          score: 0,
          ...prev,
          id: snap.id,
          title: snap.title,
          poster: snap.poster,
          year: snap.year,
          genres: snap.genres,
          originalLanguage: snap.originalLanguage,
          mediaType: snap.mediaType,
          review,
          reviewedAt: review ? Date.now() : undefined,
          ratedAt: prev?.ratedAt || Date.now(),
        };
      }
      return { ...current, ratings: nextRatings };
    });
  }, [update]);

  /** Mark a movie (or a whole title) as watched without playing it. */
  const markWatched = useCallback((media) => {
    const snap = mediaSnapshot(media);
    if (!snap) return;
    update((current) => {
      const existing = (current.history || []).find((item) => String(item.tmdbId || item.id) === snap.id);
      const nextItem = {
        ...existing,
        ...snap,
        key: snap.id,
        season: existing?.season || snap.season,
        episode: existing?.episode || snap.episode,
        watchedEpisodes: Array.isArray(existing?.watchedEpisodes) ? existing.watchedEpisodes : [],
        progressPercent: 100,
        completed: true,
        manuallyMarked: true,
        removedFromContinue: true,
        watchedAt: Date.now(),
      };
      const remaining = (current.history || []).filter((item) => String(item.tmdbId || item.id) !== snap.id);
      return {
        ...current,
        history: [nextItem, ...remaining].slice(0, HISTORY_LIMIT),
        watchLog: snap.mediaType === "tv" ? current.watchLog : addWatchEvent(current.watchLog, snap, {}),
      };
    });
  }, [update]);

  /** Undo markWatched: clears completion and removes the movie's watch-log entry. */
  const unmarkWatched = useCallback((mediaOrId) => {
    const id = String(typeof mediaOrId === "object" ? mediaOrId?.tmdbId || mediaOrId?.id || "" : mediaOrId || "").trim();
    if (!id) return;
    update((current) => ({
      ...current,
      history: (current.history || []).map((item) =>
        String(item.tmdbId || item.id) === id
          ? { ...item, completed: false, progressPercent: 0, currentTime: 0, manuallyMarked: false }
          : item
      ),
      watchLog: removeWatchEvents(current.watchLog, (e) => e.key === id),
    }));
  }, [update]);

  /**
   * Set watched state for one or more episodes of a show.
   * episodes: [{ season, episode, runtime }]
   */
  const setEpisodesWatched = useCallback((media, episodes = [], watched = true) => {
    const snap = mediaSnapshot({ ...media, mediaType: "tv", isTV: true });
    if (!snap || !Array.isArray(episodes) || episodes.length === 0) return;
    update((current) => {
      const existing = (current.history || []).find((item) => String(item.tmdbId || item.id) === snap.id);
      const watchedSet = new Set(Array.isArray(existing?.watchedEpisodes) ? existing.watchedEpisodes : []);
      let log = current.watchLog;
      let latest = null;
      for (const ep of episodes) {
        const s = Number(ep.season);
        const e = Number(ep.episode);
        if (!s && s !== 0) continue;
        if (!e) continue;
        const epKey = `S${s}E${e}`;
        if (watched) {
          watchedSet.add(epKey);
          log = addWatchEvent(log, snap, { season: s, episode: e, minutes: Number(ep.runtime) || 45 });
          if (!latest || s > latest.s || (s === latest.s && e > latest.e)) latest = { s, e };
        } else {
          watchedSet.delete(epKey);
          log = removeWatchEvents(log, (evt) => evt.key === `${snap.id}:${epKey}`);
        }
      }
      const base = existing || { ...snap, key: snap.id, currentTime: 0, progressPercent: 0, completed: false };
      const nextItem = {
        ...base,
        ...snap,
        key: snap.id,
        season: latest ? latest.s : base.season || 1,
        episode: latest ? latest.e : base.episode || 1,
        watchedEpisodes: Array.from(watchedSet),
        watchedAt: Date.now(),
        removedFromContinue: base.removedFromContinue ?? true,
      };
      const remaining = (current.history || []).filter((item) => String(item.tmdbId || item.id) !== snap.id);
      return {
        ...current,
        history: [nextItem, ...remaining].slice(0, HISTORY_LIMIT),
        watchLog: log,
      };
    });
  }, [update]);

  const toggleEpisodeWatched = useCallback((media, season, episode, runtime) => {
    const id = String(media?.tmdbId || media?.id || "");
    const existing = (readLibrary().history || []).find((item) => String(item.tmdbId || item.id) === id);
    const isWatched = Array.isArray(existing?.watchedEpisodes) && existing.watchedEpisodes.includes(`S${season}E${episode}`);
    setEpisodesWatched(media, [{ season, episode, runtime }], !isWatched);
    return !isWatched;
  }, [setEpisodesWatched]);

  /**
   * Reminder for a release or an episode air date.
   * reminder: { id, mediaType, title, poster, date: "YYYY-MM-DD", kind: "release"|"episode", season?, episode?, episodeName? }
   * Returns true when added, false when removed.
   */
  const toggleReminder = useCallback((reminder) => {
    const id = String(reminder?.id || "").trim();
    const date = String(reminder?.date || "").slice(0, 10);
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const kind = reminder.kind === "episode" ? "episode" : "release";
    const key = `${id}:${kind}:${date}`;
    let added = false;
    update((current) => {
      const list = Array.isArray(current.reminders) ? current.reminders : [];
      if (list.some((r) => r.key === key)) {
        return { ...current, reminders: list.filter((r) => r.key !== key) };
      }
      added = true;
      const entry = {
        key,
        id,
        kind,
        date,
        mediaType: reminder.mediaType === "tv" ? "tv" : "movie",
        title: String(reminder.title || "Untitled"),
        poster: reminder.poster || "",
        season: reminder.season ? Number(reminder.season) : undefined,
        episode: reminder.episode ? Number(reminder.episode) : undefined,
        episodeName: reminder.episodeName || "",
        createdAt: Date.now(),
        notifiedAt: 0,
      };
      return { ...current, reminders: [entry, ...list].slice(0, 200) };
    });
    return added;
  }, [update]);

  const hasReminder = useCallback(
    (id, kind, date) =>
      (library.reminders || []).some(
        (r) => String(r.id) === String(id) && (!kind || r.kind === kind) && (!date || r.date === String(date).slice(0, 10))
      ),
    [library.reminders]
  );

  const markRemindersNotified = useCallback((keys = []) => {
    if (!keys.length) return;
    const set = new Set(keys);
    update((current) => ({
      ...current,
      reminders: (current.reminders || []).map((r) => (set.has(r.key) ? { ...r, notifiedAt: Date.now() } : r)),
    }));
  }, [update]);

  return {
    watchlist: library.watchlist,
    reminders: library.reminders || [],
    watchLog: library.watchLog || [],
    setReview,
    markWatched,
    unmarkWatched,
    setEpisodesWatched,
    toggleEpisodeWatched,
    toggleReminder,
    hasReminder,
    markRemindersNotified,
    lists: library.lists || [],
    history: library.history,
    followedActors: library.followedActors || [],
    skippedTitles: library.skippedTitles || [],
    ratings: library.ratings || {},
    toggleWatchlist,
    toggleItemInList,
    createList,
    renameList,
    deleteList,
    addItemsToList,
    getListsForItem,
    toggleFollowActor,
    recordPlay,
    saveProgress,
    removeFromContinueWatching,
    restoreToContinueWatching,
    startOver,
    clearHistory,
    skipTitle,
    unskipTitle,
    rateTitle,
  };
}
