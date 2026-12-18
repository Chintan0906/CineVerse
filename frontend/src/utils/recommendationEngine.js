const GENRE_NAME_TO_TMDB_MOVIE_ID = {
  action: 28,
  "action & adventure": 28,
  adventure: 12,
  animation: 16,
  anime: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  mystery: 9648,
  romance: 10749,
  "sci-fi": 878,
  "science fiction": 878,
  "sci-fi & fantasy": 878,
  thriller: 53,
  war: 10752,
};

const TIMEZONE_COUNTRY_MAP = {
  "Asia/Kolkata": { code: "IN", name: "India" },
  "Asia/Calcutta": { code: "IN", name: "India" },
  "America/New_York": { code: "US", name: "United States" },
  "America/Los_Angeles": { code: "US", name: "United States" },
  "America/Chicago": { code: "US", name: "United States" },
  "America/Denver": { code: "US", name: "United States" },
  "Europe/London": { code: "GB", name: "the UK" },
  "America/Toronto": { code: "CA", name: "Canada" },
  "Australia/Sydney": { code: "AU", name: "Australia" },
  "Asia/Tokyo": { code: "JP", name: "Japan" },
  "Asia/Seoul": { code: "KR", name: "South Korea" },
  "Europe/Paris": { code: "FR", name: "France" },
  "Europe/Berlin": { code: "DE", name: "Germany" },
  "America/Sao_Paulo": { code: "BR", name: "Brazil" },
};

const COUNTRY_CODE_NAMES = {
  IN: "India",
  US: "United States",
  GB: "the UK",
  CA: "Canada",
  AU: "Australia",
  JP: "Japan",
  KR: "South Korea",
  FR: "France",
  DE: "Germany",
  BR: "Brazil",
  ES: "Spain",
  IT: "Italy",
  MX: "Mexico",
};

export function detectUserCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (TIMEZONE_COUNTRY_MAP[tz]) {
      return TIMEZONE_COUNTRY_MAP[tz];
    }
    const lang = String(navigator.language || "en-US");
    const regionPart = lang.split("-")[1]?.toUpperCase();
    if (regionPart && COUNTRY_CODE_NAMES[regionPart]) {
      return { code: regionPart, name: COUNTRY_CODE_NAMES[regionPart] };
    }
  } catch (_) {}
  return { code: "US", name: "United States" };
}

export function getTimeOfDayMood(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) {
    return {
      key: "morning",
      label: "Morning Picks",
      tagline: "Energizing adventures, family favorites & uplifting stories",
      boostGenres: ["Adventure", "Family", "Animation", "Comedy", "Documentary"],
      penaltyGenres: ["Horror"],
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      key: "afternoon",
      label: "Afternoon Escape",
      tagline: "Action blockbusters, sci-fi worlds & bingeable series",
      boostGenres: ["Action", "Sci-Fi", "Fantasy", "Adventure", "Animation"],
      penaltyGenres: [],
    };
  }
  if (hour >= 17 && hour < 22) {
    return {
      key: "evening",
      label: "Evening Prime",
      tagline: "Gripping dramas, thrillers & crowd-pleasing hits",
      boostGenres: ["Thriller", "Drama", "Comedy", "Action", "Romance", "Crime"],
      penaltyGenres: [],
    };
  }
  return {
    key: "latenight",
    label: "Late Night",
    tagline: "Dark thrillers, horrors, mysteries & atmospheric sci-fi",
    boostGenres: ["Horror", "Mystery", "Thriller", "Sci-Fi", "Crime"],
    penaltyGenres: ["Family"],
  };
}

export function buildUserTasteProfile({
  history = [],
  watchlist = [],
  lists = [],
  skippedTitles = [],
  ratings = {},
  followedActors = [],
} = {}) {
  const genreWeights = {};
  const languageWeights = {};
  const excludedIds = new Set();
  const seenIds = new Set();
  const completedIds = new Set();
  const watchlistIds = new Set();
  const ratedValues = [];

  const addGenreWeight = (genres, weight) => {
    const arr = Array.isArray(genres) ? genres : genres ? [genres] : [];
    for (const raw of arr) {
      const clean = String(raw || "").trim();
      if (!clean || clean === "Cinema") continue;
      genreWeights[clean] = (genreWeights[clean] || 0) + weight;
    }
  };

  const addLanguageWeight = (lang, weight) => {
    const code = String(lang || "").trim().toLowerCase();
    if (!code) return;
    languageWeights[code] = (languageWeights[code] || 0) + weight;
  };

  // Skipped / dismissed titles -> exclude and penalize weak patterns
  for (const skipped of skippedTitles || []) {
    const id = String(skipped?.tmdbId || skipped?.id || "").trim();
    if (id) excludedIds.add(id);
    addGenreWeight(skipped?.genres, -1.5);
  }

  // User ratings -> explicit positive or negative taste
  for (const entry of Object.values(ratings || {})) {
    const id = String(entry?.id || "").trim();
    const score = Number(entry?.score) || 0;
    if (!id || !score) continue;
    ratedValues.push(score);
    if (score >= 4) {
      addGenreWeight(entry.genres, 3.5);
      addLanguageWeight(entry.originalLanguage, 2.5);
    } else if (score <= 2) {
      excludedIds.add(id);
      addGenreWeight(entry.genres, -2.5);
    }
  }

  // Watch history + completion percentage weighting
  const sortedHistory = [...(history || [])].sort(
    (a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0)
  );
  for (const item of sortedHistory) {
    const id = String(item?.tmdbId || item?.id || "").trim();
    if (!id) continue;
    seenIds.add(id);
    const pct = Number(item?.progressPercent) || 0;
    const isCompleted = Boolean(item?.completed || pct >= 90);
    if (isCompleted) completedIds.add(id);

    let weight = 1.2;
    if (isCompleted || pct >= 75) weight = 3.0;
    else if (pct >= 25) weight = 1.8;
    else if (pct > 0 && pct < 15 && item?.removedFromContinue) weight = -0.8;

    addGenreWeight(item?.genres || item?.genre, weight);
    addLanguageWeight(item?.originalLanguage, Math.max(0.5, weight));
    const tmdbRating = parseFloat(item?.rating);
    if (tmdbRating >= 6.5 && weight > 0) ratedValues.push(tmdbRating);
  }

  // Watchlist & custom folders
  for (const saved of watchlist || []) {
    const id = String(saved?.tmdbId || saved?.id || "").trim();
    if (!id) continue;
    watchlistIds.add(id);
    addGenreWeight(saved?.genres || saved?.genre, 2.0);
    addLanguageWeight(saved?.originalLanguage, 1.5);
  }

  for (const folder of lists || []) {
    const items = Array.isArray(folder?.items) ? folder.items : [];
    if (items.length === 0) continue;
    const fName = String(folder?.name || "").toLowerCase();
    if (fName.includes("marvel") || fName.includes("action")) addGenreWeight(["Action", "Sci-Fi"], 0.8);
    if (fName.includes("horror")) addGenreWeight(["Horror", "Thriller"], 0.8);
    if (fName.includes("anime")) addGenreWeight(["Animation"], 0.8);
    if (fName.includes("family")) addGenreWeight(["Family"], 0.8);
  }

  const topGenres = Object.entries(genreWeights)
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);

  const topGenreIds = [];
  for (const g of topGenres) {
    const mapped = GENRE_NAME_TO_TMDB_MOVIE_ID[g.toLowerCase()];
    if (mapped && !topGenreIds.includes(mapped)) {
      topGenreIds.push(mapped);
    }
  }

  const browserLang =
    typeof navigator !== "undefined"
      ? String(navigator.language || "en").split("-")[0].toLowerCase()
      : "en";
  if (Object.keys(languageWeights).length === 0) {
    languageWeights[browserLang || "en"] = 1;
  }

  const preferredLanguages = Object.entries(languageWeights)
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang);

  // Pick anchor title for "Because You Watched":
  // Prefer most recent watched title that is NOT skipped/disliked or abandoned at <15%
  const becauseAnchor =
    sortedHistory.find((item) => {
      const id = String(item?.tmdbId || item?.id || "").trim();
      if (!id || excludedIds.has(id)) return false;
      const pct = Number(item?.progressPercent) || 0;
      if (pct > 0 && pct < 15 && item?.removedFromContinue) return false;
      return true;
    }) ||
    watchlist?.[0] ||
    null;

  return {
    genreWeights,
    topGenres,
    topGenreIds,
    preferredLanguages,
    excludedIds,
    seenIds,
    completedIds,
    watchlistIds,
    watchedIds: Array.from(seenIds),
    becauseAnchor,
    timeMood: getTimeOfDayMood(),
    followedActors: Array.isArray(followedActors) ? followedActors : [],
    hasPersonalSignals: seenIds.size > 0 || watchlistIds.size > 0 || Object.keys(ratings || {}).length > 0,
  };
}

export function scoreAndRankCandidates(
  candidates = [],
  profile = {},
  { excludeCompleted = true, excludeWatchlist = false, excludeSeen = false, limit = 20 } = {}
) {
  const seenKeys = new Set();
  const scored = [];
  const boostSet = new Set((profile.timeMood?.boostGenres || []).map((g) => g.toLowerCase()));
  const penaltySet = new Set((profile.timeMood?.penaltyGenres || []).map((g) => g.toLowerCase()));
  const topLang = profile.preferredLanguages?.[0] || "en";

  for (const item of candidates) {
    if (!item) continue;
    const id = String(item.tmdbId || item.id || "").trim();
    if (!id || !item.poster || String(item.poster).includes("unsplash")) continue;

    const isTv = Boolean(item.mediaType === "tv" || item.isTV);
    const dedupeKey = `${isTv ? "tv" : "movie"}:${id}`;
    if (seenKeys.has(dedupeKey)) continue;
    if (profile.excludedIds?.has(id)) continue;
    if (excludeSeen && profile.seenIds?.has(id)) continue;
    if (excludeCompleted && profile.completedIds?.has(id)) continue;
    if (excludeWatchlist && profile.watchlistIds?.has(id)) continue;

    seenKeys.add(dedupeKey);

    const itemGenres = Array.isArray(item.genres) ? item.genres : item.genre ? [item.genre] : [];
    let score = (parseFloat(item.rating) || 7.0) * 1.4;
    score += Math.min(Number(item.popularity) || 0, 180) * 0.025;

    for (const g of itemGenres) {
      const w = profile.genreWeights?.[g] || 0;
      score += w * 1.65;
      const gLower = String(g).toLowerCase();
      if (boostSet.has(gLower)) score += 2.2;
      if (penaltySet.has(gLower)) score -= 2.0;
    }

    const lang = String(item.originalLanguage || item.original_language || "").toLowerCase();
    if (lang && profile.preferredLanguages?.includes(lang)) {
      score += lang === topLang ? 2.6 : 1.4;
    }

    if (Number(item.collabScore) > 0) {
      score += Number(item.collabScore) * 6.0;
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.item);
}
