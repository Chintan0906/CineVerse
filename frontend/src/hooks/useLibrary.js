import { useCallback, useEffect, useState } from "react";
import { DEFAULT_WATCHLIST_FOLDERS } from "../data/curatedPlaylists";

const STORAGE_KEY = "cineverse.library.v1";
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
    const raw = window.localStorage.getItem(STORAGE_KEY);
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
        STORAGE_KEY,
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
    };
  }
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
    return pid;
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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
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
          .slice(0, 60),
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

      return {
        ...current,
        history: [nextItem, ...remaining]
          .sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0))
          .slice(0, 60),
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
          .slice(0, 60),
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
        delete nextRatings[snap.id];
      } else {
        nextRatings[snap.id] = {
          id: snap.id,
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

  return {
    watchlist: library.watchlist,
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
