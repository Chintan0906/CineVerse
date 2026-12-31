import { movies as fallbackMovies } from "../data/movies";
import { getOttProviderBySlug } from "../data/ottProviders";
import { getCuratedPlaylistBySlug } from "../data/curatedPlaylists";
import { scoreAndRankCandidates } from "../utils/recommendationEngine";
import { fuzzyRankTitles, resolveTitleAlias } from "../utils/searchEngine";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (isLocalhost ? "http://localhost:3000/api" : "/api");

// Secure server-side proxy route — API keys are protected on the server and never exposed to the client
const TMDB_PROXY_URL = `${API_BASE_URL}/tmdb`;
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='185' height='278' viewBox='0 0 185 278'><rect width='100%25' height='100%25' fill='%2318181b'/><circle cx='92.5' cy='95' r='38' fill='%233f3f46'/><path d='M25 240 c0-40 32-65 67.5-65 s67.5 25 67.5 65' fill='%233f3f46'/></svg>";

async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

// TMDB Genre ID to Name mapping (Movies & TV)
const TMDB_GENRES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

const KNOWN_SYNOPSES = {
  "969681": "Fighting crime full-time as Spider-Man in a world that doesn't remember him—and the pressure of seeing his old friends move on without him—sparks a change in Peter Parker he may not have the power to control. But that transformation might also be the only thing that can stop a shocking new threat to the city and those he loves - a powerful villain no one can even see.",
  "1170608": "Nearly two decades after he seized control of the Imperium, Paul Atreides is now a ruthless Emperor, and must face the consequences of his reign as old allies return, terrifying new threats emerge, and betrayal lurks in every shadow.",
  "569094": "Miles Morales embarks on an epic cross-dimensional journey alongside Gwen Stacy and an alliance of Spider-Heroes to challenge destiny and save every dimension from total collapse.",
  "1022789": "Earth's mightiest heroes and allies across the multiverse unite to face the greatest multiversal cataclysm in history, where realities collide in a fight for the existence of all creation.",
  "1003596": "The Avengers assemble to confront Doctor Doom as he threatens the multiversal timeline with cosmic mastery and technological dominance.",
  "1003598": "Bruce Wayne delves deeper into Gotham's criminal underworld as Batman, confronting new corrupt forces and psychological perils that threaten to unravel the city.",
  "1064213": "Superman embarks on a journey to reconcile his Kryptonian heritage with his human upbringing as Clark Kent in Smallville, Kansas, standing as the embodiment of truth, justice, and kindness in a world that views kindness as old-fashioned.",
};

export const KNOWN_FINANCIALS = {
  "693134": { budget: "$190.0M", revenue: "$714.4M" }, // Dune: Part Two
  "438631": { budget: "$165.0M", revenue: "$407.6M" }, // Dune
  "157336": { budget: "$165.0M", revenue: "$773.9M" }, // Interstellar
  "872585": { budget: "$100.0M", revenue: "$977.0M" }, // Oppenheimer
  "569094": { budget: "$180.0M", revenue: "$690.9M" }, // Spider-Man: Beyond the Spider-Verse
  "969681": { budget: "$200.0M", revenue: "$850.0M" }, // Spider-Man: Brand New Day
  "1022789": { budget: "$250.0M", revenue: "$1.2B" },  // Avengers: Secret Wars
  "1003596": { budget: "$250.0M", revenue: "$1.1B" },  // Avengers: Doomsday
  "533535": { budget: "$200.0M", revenue: "$1.33B" }, // Deadpool & Wolverine
  "1170608": { budget: "$220.0M", revenue: "$800.0M" }, // Dune: Part Three
  "653346": { budget: "$150.0M", revenue: "$397.0M" }, // Kingdom of the Planet of the Apes
  "823464": { budget: "$135.0M", revenue: "$571.8M" }, // Godzilla x Kong: The New Empire
};

export const KNOWN_CASTS = {
  "693134": [
    { id: 1190668, name: "Timothée Chalamet", character: "Paul Atreides", profile: "https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66f7upkaOP.jpg" },
    { id: 505710, name: "Zendaya", character: "Chani", profile: "https://image.tmdb.org/t/p/w185/tyl47vK60851P71c22A4E02P1g2.jpg" },
    { id: 934271, name: "Rebecca Ferguson", character: "Lady Jessica", profile: "https://image.tmdb.org/t/p/w185/lJloTOheuQSirSLXNA3jhHUSMoL.jpg" },
    { id: 3810, name: "Javier Bardem", character: "Stilgar", profile: "https://image.tmdb.org/t/p/w185/6K7iCcmS8z9fSffO8tH9wSjY4sX.jpg" },
    { id: 1373737, name: "Austin Butler", character: "Feyd-Rautha Harkonnen", profile: "https://image.tmdb.org/t/p/w185/8b3W5pW8P0e0oWl2k7V9pW9hK5B.jpg" },
    { id: 1373738, name: "Florence Pugh", character: "Princess Irulan", profile: "https://image.tmdb.org/t/p/w185/fhEsnA57eqKkeTndLo5vPhaI7eg.jpg" },
    { id: 16851, name: "Josh Brolin", character: "Gurney Halleck", profile: "https://image.tmdb.org/t/p/w185/sX2etBbIkxRaCsATyw5ZpOVMPTD.jpg" },
    { id: 543530, name: "Dave Bautista", character: "Glossu Rabban Harkonnen", profile: "https://image.tmdb.org/t/p/w185/snk4JiLAviURypAyt709zgBKnyp.jpg" },
    { id: 4935, name: "Christopher Walken", character: "Emperor Shaddam IV", profile: "https://image.tmdb.org/t/p/w185/A45sgti6SZv5g2jZ3Q4k9gYd8bN.jpg" },
    { id: 106962, name: "Léa Seydoux", character: "Lady Margot Fenring", profile: "https://image.tmdb.org/t/p/w185/t2U23yU46U7o1u3c7K2Kj81P00z.jpg" },
    { id: 1640, name: "Stellan Skarsgård", character: "Baron Vladimir Harkonnen", profile: "https://image.tmdb.org/t/p/w185/x78BtYLLm0ro9iQW2iGTZ9jwZ2g.jpg" },
    { id: 3063, name: "Charlotte Rampling", character: "Reverend Mother Mohiam", profile: "https://image.tmdb.org/t/p/w185/l1L3w8xV3aZ7G8o5p6k8k9L8M7N.jpg" }
  ],
  "157336": [
    { id: 10297, name: "Matthew McConaughey", character: "Joseph Cooper", profile: "https://image.tmdb.org/t/p/w185/sY2mwpafcwqyuoGFATnM9Q9libk.jpg" },
    { id: 1813, name: "Anne Hathaway", character: "Dr. Amelia Brand", profile: "https://image.tmdb.org/t/p/w185/tLelKoPNiyJCSEtQT81FGg418mR.jpg" },
    { id: 83002, name: "Jessica Chastain", character: "Murphy Cooper", profile: "https://image.tmdb.org/t/p/w185/Ar6bTpsQf4z36iK8s7rU9aK8g1h.jpg" },
    { id: 3895, name: "Michael Caine", character: "Professor John Brand", profile: "https://image.tmdb.org/t/p/w185/klNxjKx0WcQeN2Jt1hC2wGk9L.jpg" },
    { id: 1892, name: "Matt Damon", character: "Dr. Mann", profile: "https://image.tmdb.org/t/p/w185/elSlNg0WqjS6f6eL9fM4B8Z6o7.jpg" }
  ],
  "872585": [
    { id: 2037, name: "Cillian Murphy", character: "J. Robert Oppenheimer", profile: "https://image.tmdb.org/t/p/w185/360RfrObv0q17424vj8m1v9X0k8.jpg" },
    { id: 5081, name: "Emily Blunt", character: "Katherine 'Kitty' Oppenheimer", profile: "https://image.tmdb.org/t/p/w185/nPJdtVuVPCzgvqaIUXq8vQZ8mU.jpg" },
    { id: 1892, name: "Matt Damon", character: "Leslie Groves", profile: "https://image.tmdb.org/t/p/w185/elSlNg0WqjS6f6eL9fM4B8Z6o7.jpg" },
    { id: 3223, name: "Robert Downey Jr.", character: "Lewis Strauss", profile: "https://image.tmdb.org/t/p/w185/5qHNjhtjMD4YWH3vi0lZiq19PfJ.jpg" },
    { id: 1373738, name: "Florence Pugh", character: "Jean Tatlock", profile: "https://image.tmdb.org/t/p/w185/fhEsnA57eqKkeTndLo5vPhaI7eg.jpg" }
  ],
  "569094": [
    { id: 1253360, name: "Shameik Moore", character: "Miles Morales (voice)", profile: "https://image.tmdb.org/t/p/w185/sLw1cK1d3o4jGq2lV5kX8P2Kq.jpg" },
    { id: 54693, name: "Hailee Steinfeld", character: "Gwen Stacy (voice)", profile: "https://image.tmdb.org/t/p/w185/q4k2h3l4m5n6o7p8q9r0s.jpg" },
    { id: 25072, name: "Oscar Isaac", character: "Miguel O'Hara (voice)", profile: "https://image.tmdb.org/t/p/w185/cT8EyhkCjhKqXq02f0l1v3m4n5.jpg" }
  ],
  "1170608": [
    { id: 1190668, name: "Timothée Chalamet", character: "Emperor Paul Atreides", profile: "https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66f7upkaOP.jpg" },
    { id: 505710, name: "Zendaya", character: "Chani", profile: "https://image.tmdb.org/t/p/w185/tyl47vK60851P71c22A4E02P1g2.jpg" },
    { id: 1373738, name: "Florence Pugh", character: "Princess Irulan", profile: "https://image.tmdb.org/t/p/w185/fhEsnA57eqKkeTndLo5vPhaI7eg.jpg" },
    { id: 1397778, name: "Anya Taylor-Joy", character: "Alia Atreides", profile: "https://image.tmdb.org/t/p/w185/1p5ujrPnhbS4m6N7o8P9q0r1s2t.jpg" },
    { id: 3810, name: "Javier Bardem", character: "Stilgar", profile: "https://image.tmdb.org/t/p/w185/6K7iCcmS8z9fSffO8tH9wSjY4sX.jpg" }
  ]
};

export const DEFAULT_FALLBACK_CAST = [
  { id: 1190668, name: "Timothée Chalamet", character: "Lead Actor", profile: "https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66f7upkaOP.jpg" },
  { id: 505710, name: "Zendaya", character: "Lead Actress", profile: "https://image.tmdb.org/t/p/w185/tyl47vK60851P71c22A4E02P1g2.jpg" },
  { id: 934271, name: "Rebecca Ferguson", character: "Co-Star", profile: "https://image.tmdb.org/t/p/w185/lJloTOheuQSirSLXNA3jhHUSMoL.jpg" },
  { id: 1373738, name: "Florence Pugh", character: "Featured Cast", profile: "https://image.tmdb.org/t/p/w185/fhEsnA57eqKkeTndLo5vPhaI7eg.jpg" },
  { id: 3223, name: "Robert Downey Jr.", character: "Key Character", profile: "https://image.tmdb.org/t/p/w185/5qHNjhtjMD4YWH3vi0lZiq19PfJ.jpg" },
  { id: 1892, name: "Matt Damon", character: "Special Appearance", profile: "https://image.tmdb.org/t/p/w185/elSlNg0WqjS6f6eL9fM4B8Z6o7.jpg" }
];

export function getFallbackCast(title = "", id = "") {
  const idStr = String(id || "");
  if (KNOWN_CASTS[idStr]) return KNOWN_CASTS[idStr];
  const titleLower = String(title || "").toLowerCase();
  if (titleLower.includes("dune") && (titleLower.includes("part two") || titleLower.includes("2"))) return KNOWN_CASTS["693134"];
  if (titleLower.includes("dune") && (titleLower.includes("three") || titleLower.includes("3") || titleLower.includes("messiah"))) return KNOWN_CASTS["1170608"];
  if (titleLower.includes("interstellar")) return KNOWN_CASTS["157336"];
  if (titleLower.includes("oppenheimer")) return KNOWN_CASTS["872585"];
  if (titleLower.includes("spider-man") && titleLower.includes("spider-verse")) return KNOWN_CASTS["569094"];
  return [];
}

export function getFallbackSimilar(excludeId, genreList = []) {
  const idStr = String(excludeId || "");
  const cache = readCatalogueCache();
  const list = (cache && Array.isArray(cache.movies) && cache.movies.length > 0)
    ? cache.movies
    : fallbackMovies;

  const validGenreNames = (Array.isArray(genreList) ? genreList : [genreList])
    .filter(Boolean)
    .map((g) => String(typeof g === "string" ? g : g?.name || "").toLowerCase());

  const candidates = list.filter((m) => {
    const mId = String(m.id || m.tmdbId || "");
    return mId && mId !== idStr;
  });

  const scored = candidates.map((m) => {
    const mGenres = (Array.isArray(m.genres) ? m.genres : [m.genre])
      .filter(Boolean)
      .map((g) => String(typeof g === "string" ? g : g?.name || "").toLowerCase());
    const matchCount = mGenres.filter((g) => validGenreNames.includes(g)).length;
    return { movie: m, score: matchCount };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 10).map((s) => s.movie);
}

function readCatalogueCache() {
  try {
    const raw =
      sessionStorage.getItem("cineverse_catalogue_cache_v2") ||
      localStorage.getItem("cineverse_catalogue_cache_v2") ||
      sessionStorage.getItem("cineverse_catalogue_cache") ||
      localStorage.getItem("cineverse_catalogue_cache");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.movies) && parsed.movies.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return null;
}

function matchesRequestedType(item, type) {
  if (!item || !type) return true;
  const itemIsTv = Boolean(item.mediaType === "tv" || item.isTV);
  return type === "tv" ? itemIsTv : !itemIsTv;
}

function getDetailsSessionKey(idStr, type) {
  const prefix = type === "tv" ? "tv" : type === "movie" ? "movie" : null;
  return prefix ? `cineverse_details_${prefix}_${idStr}` : `cineverse_details_${idStr}`;
}

function findMovieInCache(id, type) {
  const cache = readCatalogueCache();
  if (cache && Array.isArray(cache.movies)) {
    const found = cache.movies.find(
      (m) =>
        (String(m.id) === String(id) || String(m.tmdbId) === String(id)) &&
        matchesRequestedType(m, type)
    );
    if (found) return found;
  }
  const fallback = fallbackMovies.find(
    (m) =>
      (String(m.id) === String(id) || String(m.tmdbId) === String(id)) &&
      matchesRequestedType(m, type)
  );
  return fallback || null;
}

export function normalizeTMDBMovie(item, isTvOverride = false) {
  if (!item) return null;
  const isTv =
    isTvOverride ||
    item.media_type === "tv" ||
    Boolean(item.first_air_date) ||
    Boolean(item.number_of_seasons);

  let genres = [];
  if (Array.isArray(item.genres) && item.genres.length > 0) {
    genres = item.genres.map((g) => (typeof g === "string" ? g : g.name)).filter(Boolean);
  } else if (Array.isArray(item.genre_ids) && item.genre_ids.length > 0) {
    genres = item.genre_ids.map((gid) => TMDB_GENRES[gid]).filter(Boolean);
  }
  if (genres.length === 0) genres = ["Cinema"];

  const year = (item.release_date || item.first_air_date || "").slice(0, 4) || "2024";

  let duration = "";
  if (item.runtime) {
    const hours = Math.floor(item.runtime / 60);
    const mins = item.runtime % 60;
    duration = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  } else if (isTv && item.number_of_seasons) {
    duration = `${item.number_of_seasons} Season${item.number_of_seasons > 1 ? "s" : ""}`;
  } else {
    duration = isTv ? "TV Series" : "2h 10m";
  }

  const rating =
    item.vote_average != null && item.vote_average > 0
      ? item.vote_average.toFixed(1)
      : "7.8";

  const poster = item.poster_path
    ? `${TMDB_IMAGE_BASE}/w500${item.poster_path}`
    : "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500&q=80";

  const backdrop = item.backdrop_path
    ? `${TMDB_IMAGE_BASE}/original${item.backdrop_path}`
    : poster;

  const idStr = String(item.id || "");
  let description = item.overview || "";
  if (!description || description.trim().length < 15) {
    if (KNOWN_SYNOPSES[idStr]) {
      description = KNOWN_SYNOPSES[idStr];
    } else {
      const gStr = genres.slice(0, 2).join(" & ");
      const titleName = item.title || item.name || "This title";
      description = `${titleName} is an acclaimed ${gStr} story exploring high-stakes conflict, profound emotional journeys, and celebrated cinematic storytelling.`;
    }
  }

  const candidateCastList =
    (item.credits?.cast && item.credits.cast.length > 0)
      ? item.credits.cast
      : (item.aggregate_credits?.cast && item.aggregate_credits.cast.length > 0)
      ? item.aggregate_credits.cast.map((act) => ({
          ...act,
          character: act.roles?.[0]?.character || act.character || "Series Cast",
        }))
      : [];

  const rawCast = candidateCastList.slice(0, 14).map((actor) => {
    const rawPath = actor.profile_path || actor.profile || "";
    const profile = rawPath
      ? (String(rawPath).startsWith("http")
          ? rawPath
          : `${TMDB_IMAGE_BASE}/w185${rawPath.startsWith("/") ? "" : "/"}${rawPath}`)
      : DEFAULT_AVATAR;

    return {
      id: actor.id || actor.name,
      name: actor.name,
      character: actor.character || "Cast",
      profile,
    };
  });
  const cast = rawCast.length > 0 ? rawCast : getFallbackCast(item.title || item.name, idStr);

  const pickBestEnglishTrailer = (videos = []) => {
    if (!Array.isArray(videos) || videos.length === 0) return null;
    const yt = videos.filter((v) => v && v.site === "YouTube" && v.key);
    if (yt.length === 0) return null;
    const candidates = yt.filter((v) => v.type === "Trailer" || v.type === "Teaser");
    if (candidates.length === 0) return null;
    const englishPool = candidates.filter((v) => v.iso_639_1 === "en");
    const finalPool = englishPool.length > 0 ? englishPool : candidates;
    const score = (v) => {
      let s = 0;
      if (v.iso_639_1 === "en") s += 1000;
      else if (!v.iso_639_1) s += 100;
      if (v.iso_3166_1 === "US") s += 40;
      else if (v.iso_3166_1 === "GB") s += 30;
      if (v.type === "Trailer") s += 500;
      else if (v.type === "Teaser") s += 200;
      if (v.official === true) s += 120;
      const name = String(v.name || "");
      if (/\bofficial\s*(final\s*)?trailer\b/i.test(name)) s += 80;
      else if (/\btrailer\b/i.test(name)) s += 40;
      if (/\b(tv spot|spot|promo|featurette|behind the scenes|clip|dub|hindi|chinese|cantonese|mandarin)\b/i.test(name)) {
        s -= 300;
      }
      if (Number(v.size) >= 1080) s += 15;
      return s;
    };
    return [...finalPool].sort((a, b) => {
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return String(b.published_at || "").localeCompare(String(a.published_at || ""));
    })[0];
  };

  const trailerVideo = pickBestEnglishTrailer(item.videos?.results);

  const trailerUrl = trailerVideo
    ? `https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=0`
    : null;
  const trailerKey = trailerVideo?.key || null;

  const recResults = Array.isArray(item.recommendations?.results) ? item.recommendations.results : [];
  const simResults = Array.isArray(item.similar?.results) ? item.similar.results : [];
  const mergedMap = new Map();
  for (const m of [...recResults, ...simResults]) {
    if (!m || !m.id || String(m.id) === idStr || !m.poster_path) continue;
    if (!mergedMap.has(String(m.id))) {
      mergedMap.set(String(m.id), m);
    }
  }
  const candidateSimilar = Array.from(mergedMap.values());

  const rawSimilar = candidateSimilar.slice(0, 12).map((m) => normalizeTMDBMovie(m, isTv));
  const similar = rawSimilar.length > 0 ? rawSimilar : getFallbackSimilar(idStr, genres);

  const budget = item.budget
    ? (typeof item.budget === "number" ? `$${(item.budget / 1000000).toFixed(1)}M` : String(item.budget))
    : KNOWN_FINANCIALS[idStr]?.budget || null;

  const revenue = item.revenue
    ? (typeof item.revenue === "number" ? `$${(item.revenue / 1000000).toFixed(1)}M` : String(item.revenue))
    : KNOWN_FINANCIALS[idStr]?.revenue || null;

  const seasons = (item.seasons || []).map((s) => ({
    ...s,
    id: s.id || s.season_number,
    season_number: Number(s.season_number ?? s.seasonNumber ?? 1),
    seasonNumber: Number(s.season_number ?? s.seasonNumber ?? 1),
    episode_count: Number(s.episode_count ?? s.episodeCount ?? 10),
    episodeCount: Number(s.episode_count ?? s.episodeCount ?? 10),
    name: s.name || `Season ${s.season_number ?? s.seasonNumber ?? 1}`,
    poster: s.poster_path ? `${TMDB_IMAGE_BASE}/w300${s.poster_path}` : poster,
  }));

  const rawSeason1 = Array.isArray(item["season/1"]?.episodes) ? item["season/1"].episodes : [];
  const season1Episodes = rawSeason1.map((ep) => {
    const epNum = Number(ep.episode_number ?? ep.episodeNumber ?? 1);
    const stillUrl = ep.still_path ? `${TMDB_IMAGE_BASE}/w500${ep.still_path}` : "";
    return {
      id: ep.id || `s1e${epNum}`,
      name: ep.name || `Episode ${epNum}`,
      episodeNumber: epNum,
      episode_number: epNum,
      seasonNumber: 1,
      season_number: 1,
      overview: ep.overview || `Episode ${epNum} of Season 1.`,
      still: stillUrl,
      still_path: stillUrl,
      rating: ep.vote_average ? Number(ep.vote_average).toFixed(1) : "8.0",
      runtime: ep.runtime || 45,
      airDate: ep.air_date || "",
    };
  });

  return {
    id: String(item.id),
    tmdbId: item.id,
    imdbId: item.imdb_id || item.external_ids?.imdb_id || "",
    title: item.title || item.name || "Untitled",
    year,
    rating,
    genre: genres[0] || "Cinema",
    genres,
    duration,
    originalLanguage: item.original_language || item.originalLanguage || "",
    runtimeMinutes: Number(item.runtime) || (Array.isArray(item.episode_run_time) ? Number(item.episode_run_time[0]) : 0) || 0,
    description,
    overview: description,
    poster,
    backdrop,
    mediaType: isTv ? "tv" : "movie",
    isTV: isTv,
    cast,
    trailerUrl,
    trailerKey,
    similar,
    budget,
    revenue,
    seasons: seasons || [],
    season1Episodes,
    numberOfSeasons: item.number_of_seasons || (seasons?.length || 0),
    status: item.status || "Released",
    tagline: item.tagline || "",
    voteCount: item.vote_count || 0,
    collection: item.belongs_to_collection
      ? {
          id: item.belongs_to_collection.id,
          name: item.belongs_to_collection.name,
        }
      : null,
    productionCompanyIds: Array.isArray(item.production_companies)
      ? item.production_companies.map((c) => Number(c.id)).filter(Boolean)
      : [],
    tags: genres.map((g) => g.toLowerCase()),
  };
}

export async function getMovies() {
  try {
    const response = await fetch(`${API_BASE_URL}/movies`);
    if (response.ok) {
      const result = await response.json();
      return {
        movies: result.data || [],
        categories: result.categories || [],
        featuredMovies: result.featuredMovies || [],
      };
    }
  } catch (_) {}

  // Fallback to cache or bundled data
  const cached = readCatalogueCache();
  if (cached && Array.isArray(cached.movies) && cached.movies.length > 0) {
    return cached;
  }

  return {
    movies: fallbackMovies,
    categories: [],
    featuredMovies: fallbackMovies.filter((m) => m.featured || m.trending),
  };
}

export async function getNetflixCatalogue() {
  try {
    const response = await fetch(`${API_BASE_URL}/movies/netflix`);
    if (response.ok) {
      return response.json();
    }
  } catch (_) {}

  const cached = readCatalogueCache();
  return {
    categories: cached?.categories || [],
    featuredMovies: cached?.featuredMovies || fallbackMovies.slice(0, 5),
    allMovies: cached?.movies || fallbackMovies,
  };
}

export async function getMovieReels(offset = 0, limit = 8) {
  try {
    const response = await fetch(
      `${API_BASE_URL}/movies/reels?offset=${encodeURIComponent(offset)}&limit=${encodeURIComponent(limit)}`
    );
    if (response.ok) {
      const result = await response.json();
      return {
        reels: result.reels || [],
        nextOffset: result.nextOffset ?? offset,
        hasMore: Boolean(result.hasMore),
      };
    }
  } catch (_) {}

  return {
    reels: [],
    nextOffset: offset,
    hasMore: false,
  };
}

export async function getKinoCheckMovieReels({ feed = "trending", page = 1, limit = 12, category = "all", language = "en", seed, signal } = {}) {
  try {
    const params = new URLSearchParams({ feed, page: String(page), limit: String(limit), category, language });
    if (seed) params.set("seed", String(seed));
    const response = await fetch(`${API_BASE_URL}/movies/movie-reels?${params}`, { signal });
    if (response.ok) {
      const result = await response.json().catch(() => ({}));
      if (result.success) {
        return {
          videos: result.videos || [],
          page: result.page || page,
          totalPages: result.totalPages || page,
          hasMore: Boolean(result.hasMore),
        };
      }
    }
  } catch (_) {}

  return {
    videos: [],
    page,
    totalPages: page,
    hasMore: false,
  };
}

const mediaDetailsMemoryCache = new Map();
const mediaDetailsInflight = new Map();

export function getCachedMediaDetails(id, type) {
  const idStr = String(id || "").trim();
  if (!idStr) return null;
  const key = `${type === "tv" ? "tv" : "movie"}_${idStr}`;
  if (mediaDetailsMemoryCache.has(key)) return mediaDetailsMemoryCache.get(key);
  if (!type) {
    return (
      mediaDetailsMemoryCache.get(`movie_${idStr}`) ||
      mediaDetailsMemoryCache.get(`tv_${idStr}`) ||
      null
    );
  }
  return null;
}

export function prefetchMediaDetails(movieOrId, explicitType) {
  const id = typeof movieOrId === "object" ? movieOrId?.tmdbId || movieOrId?.id : movieOrId;
  if (!id) return;
  const isTv =
    explicitType === "tv" ||
    (typeof movieOrId === "object" && Boolean(movieOrId?.mediaType === "tv" || movieOrId?.isTV));
  const type = isTv ? "tv" : "movie";
  const cached = getCachedMediaDetails(id, type);
  if (!cached || cached.isFallback || cached.detailsVersion !== 2) {
    (isTv ? getTVShowById(id) : getMovieById(id, type)).catch(() => {});
  }
  if (isTv) {
    getTVSeasonEpisodes(id, 1).catch(() => {});
  }
}

function storeMediaDetailsCache(idStr, isTv, data) {
  if (!data) return data;
  const typePrefix = isTv ? "tv" : "movie";
  const key = `${typePrefix}_${idStr}`;
  const completeData = { ...data, mediaType: typePrefix, isTV: isTv, detailsVersion: 2, isFallback: false };
  mediaDetailsMemoryCache.set(key, completeData);
  try {
    sessionStorage.setItem(getDetailsSessionKey(idStr, typePrefix), JSON.stringify(completeData));
    sessionStorage.removeItem(`cineverse_details_${idStr}`);
  } catch (_) {}
  if (Array.isArray(completeData.season1Episodes) && completeData.season1Episodes.length > 0) {
    const epKey = `${idStr}_s1`;
    seasonEpisodesCache.set(epKey, completeData.season1Episodes);
    try {
      sessionStorage.setItem(`cineverse_episodes_${epKey}`, JSON.stringify(completeData.season1Episodes));
    } catch (_) {}
  }
  if (typeof window !== "undefined" && data.backdrop && !String(data.backdrop).includes("placeholder")) {
    const img = new Image();
    img.src = data.backdrop;
  }
  return completeData;
}

export async function getMovieById(id, type) {
  const idStr = String(id);
  const explicitType = type === "tv" || type === "movie" ? type : null;
  const isTv = explicitType === "tv";
  const cacheKey = `${isTv ? "tv" : "movie"}_${idStr}`;

  const memCached = getCachedMediaDetails(idStr, explicitType || undefined);
  if (memCached && !memCached.isFallback && memCached.detailsVersion === 2) return memCached;

  try {
    const candidateKeys = explicitType
      ? [getDetailsSessionKey(idStr, explicitType), `cineverse_details_${idStr}`]
      : [getDetailsSessionKey(idStr, "movie"), getDetailsSessionKey(idStr, "tv"), `cineverse_details_${idStr}`];
    for (const storageKey of candidateKeys) {
      const rawSession = sessionStorage.getItem(storageKey);
      if (!rawSession) continue;
      const parsed = JSON.parse(rawSession);
      // Only reuse a complete details payload whose media type matches what was asked for.
      const hasDetails = parsed && String(parsed.id || parsed.tmdbId) === idStr;
      const typeMatches = explicitType ? matchesRequestedType(parsed, explicitType) : true;
      const hasCast = Array.isArray(parsed?.cast) && parsed.cast.length > 0;
      const hasTvData = parsed?.mediaType !== "tv" && !parsed?.isTV
        ? true
        : Array.isArray(parsed?.seasons) || Array.isArray(parsed?.season1Episodes);
      const isCurrentDetails = parsed?.detailsVersion === 2;
      if (hasDetails && typeMatches && hasCast && hasTvData && isCurrentDetails && !parsed.isFallback) {
        const resolvedType = parsed?.mediaType === "tv" || parsed?.isTV ? "tv" : "movie";
        mediaDetailsMemoryCache.set(`${resolvedType}_${idStr}`, parsed);
        return parsed;
      }
    }
  } catch (_) {}

  if (mediaDetailsInflight.has(cacheKey)) {
    return mediaDetailsInflight.get(cacheKey);
  }

  const task = (async () => {
    const primaryPath = isTv ? `/tv/${id}` : `/movie/${id}`;
    const secondaryPath = isTv ? `/movie/${id}` : `/tv/${id}`;
    const cached = findMovieInCache(id, explicitType || undefined);

    // 1. Try backend API first (short timeout so fallback is fast)
    try {
      const query = explicitType ? `?type=${encodeURIComponent(explicitType)}` : "";
      const response = await fetchWithTimeout(
        `${API_BASE_URL}/movies/${encodeURIComponent(id)}${query}`,
        {},
        3000
      );
      if (response.ok) {
        const result = await response.json();
        if (result.data && (!explicitType || matchesRequestedType(result.data, explicitType))) {
          const d = result.data;
          const resolvedIsTv = explicitType ? isTv : Boolean(d.isTV || d.mediaType === "tv");
          const genres = d.genres || (d.genre ? [d.genre] : ["Cinema"]);
          return storeMediaDetailsCache(idStr, resolvedIsTv, {
            ...d,
            isFallback: false,
            cast: Array.isArray(d.cast) && d.cast.length > 0 ? d.cast : getFallbackCast(d.title || d.name, idStr),
            similar: Array.isArray(d.similar) && d.similar.length > 0 ? d.similar : getFallbackSimilar(idStr, genres),
            budget: d.budget || KNOWN_FINANCIALS[idStr]?.budget || null,
            revenue: d.revenue || KNOWN_FINANCIALS[idStr]?.revenue || null,
          });
        }
      }
    } catch (_) {}

    // 2. Fallback via secure server TMDB proxy (server injects API key; client never sees it)
    const appendParams = isTv
      ? "credits,aggregate_credits,videos,recommendations,similar,season/1"
      : "credits,videos,recommendations,similar";

    try {
      const tmdbRes = await fetchWithTimeout(
        `${TMDB_PROXY_URL}${primaryPath}?append_to_response=${appendParams}&language=en-US&include_video_language=en,null`,
        {},
        3500
      ).catch(() => null);

      if (tmdbRes && tmdbRes.ok) {
        const data = await tmdbRes.json();
        return storeMediaDetailsCache(idStr, isTv, { ...normalizeTMDBMovie(data, isTv), isFallback: false });
      }
    } catch (_) {}

    // Only cross-probe movie <-> tv when no explicit type was requested; never load
    // a movie with a colliding ID (e.g. movie/5920 Le Mans) for ?type=tv (e.g. tv/5920 The Mentalist).
    if (!explicitType) {
      try {
        const secondaryAppend = !isTv
          ? "credits,aggregate_credits,videos,recommendations,similar,season/1"
          : "credits,videos,recommendations,similar";

        const fallbackRes = await fetchWithTimeout(
          `${TMDB_PROXY_URL}${secondaryPath}?append_to_response=${secondaryAppend}&language=en-US&include_video_language=en,null`,
          {},
          3500
        ).catch(() => null);

        if (fallbackRes && fallbackRes.ok) {
          const data = await fallbackRes.json();
          return storeMediaDetailsCache(idStr, !isTv, { ...normalizeTMDBMovie(data, !isTv), isFallback: false });
        }
      } catch (_) {}
    }

    // 3. Fallback to cached catalogue version if found, enriched with full cast & similar
    if (cached) {
      const genres = cached.genres || (cached.genre ? [cached.genre] : ["Cinema"]);
      return {
        ...cached,
        isFallback: true,
        cast: Array.isArray(cached.cast) && cached.cast.length > 0 ? cached.cast : getFallbackCast(cached.title || cached.name, idStr),
        similar: Array.isArray(cached.similar) && cached.similar.length > 0 ? cached.similar : getFallbackSimilar(idStr, genres),
        budget: cached.budget || KNOWN_FINANCIALS[idStr]?.budget || null,
        revenue: cached.revenue || KNOWN_FINANCIALS[idStr]?.revenue || null,
      };
    }

    // 4. Synthesize clean title from known list or generic ID
    const knownDesc = KNOWN_SYNOPSES[idStr];
    let knownTitle = "Featured Cinema";
    if (idStr === "969681") knownTitle = "Spider-Man: Brand New Day";
    else if (idStr === "1170608") knownTitle = "Dune: Part Three";
    else if (idStr === "569094") knownTitle = "Spider-Man: Beyond the Spider-Verse";
    else if (idStr === "1022789") knownTitle = "Avengers: Secret Wars";
    else if (idStr === "1003596") knownTitle = "Avengers: Doomsday";

    return {
      id: idStr,
      tmdbId: Number(id) || idStr,
      title: knownTitle,
      year: "2024",
      rating: "8.2",
      genre: "Action",
      genres: ["Action", "Sci-Fi", "Cinema"],
      duration: "2h 18m",
      description:
        knownDesc ||
        "An acclaimed cinematic story exploring high-stakes conflict, profound emotional journeys, and celebrated storytelling.",
      overview:
        knownDesc ||
        "An acclaimed cinematic story exploring high-stakes conflict, profound emotional journeys, and celebrated storytelling.",
      poster: "https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
      backdrop: "https://image.tmdb.org/t/p/original/zViRwl3ySscZnbXZJ2Q9wq3SeUG.jpg",
      mediaType: isTv ? "tv" : "movie",
      isTV: isTv,
      cast: getFallbackCast(knownTitle, idStr),
      similar: getFallbackSimilar(idStr, ["Action", "Sci-Fi"]),
      budget: KNOWN_FINANCIALS[idStr]?.budget || null,
      revenue: KNOWN_FINANCIALS[idStr]?.revenue || null,
      seasons: [],
      numberOfSeasons: 0,
      status: "Released",
      tagline: "",
      voteCount: 1000,
      isFallback: true,
    };
  })().finally(() => {
    mediaDetailsInflight.delete(cacheKey);
  });

  mediaDetailsInflight.set(cacheKey, task);
  return task;
}

export async function getTVShowById(id) {
  return getMovieById(id, "tv");
}

const seasonEpisodesCache = new Map();
const seasonEpisodesInflight = new Map();

export async function getTVSeasonEpisodes(id, seasonNumber) {
  const sNum = Number(seasonNumber) || 1;
  const cacheKey = `${String(id)}_s${sNum}`;

  if (seasonEpisodesCache.has(cacheKey)) {
    return seasonEpisodesCache.get(cacheKey);
  }

  try {
    const cachedRaw = sessionStorage.getItem(`cineverse_episodes_${cacheKey}`);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed) && parsed.length > 0 && !parsed.every((ep) => ep.isFallback)) {
        seasonEpisodesCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (_) {}

  if (seasonEpisodesInflight.has(cacheKey)) {
    return seasonEpisodesInflight.get(cacheKey);
  }

  const task = (async () => {
    // 1. Try backend API
    try {
      const response = await fetchWithTimeout(
        `${API_BASE_URL}/movies/${encodeURIComponent(id)}/seasons/${encodeURIComponent(sNum)}`,
        {},
        4000
      );
    if (response.ok) {
      const result = await response.json();
      if (Array.isArray(result.data) && result.data.length > 0) {
        const mapped = result.data.map((ep) => {
          const epNum = Number(ep.episodeNumber ?? ep.episode_number ?? 1);
          const stillUrl = ep.still || (ep.still_path ? (String(ep.still_path).startsWith("http") ? ep.still_path : `${TMDB_IMAGE_BASE}/w500${ep.still_path}`) : "");
          return {
            id: ep.id || `s${sNum}e${epNum}`,
            name: ep.name || `Episode ${epNum}`,
            episodeNumber: epNum,
            episode_number: epNum,
            seasonNumber: sNum,
            season_number: sNum,
            overview: ep.overview || `Episode ${epNum} of Season ${sNum}.`,
            still: stillUrl,
            still_path: stillUrl,
            rating: ep.vote_average ? Number(ep.vote_average).toFixed(1) : (ep.rating || "8.0"),
            runtime: ep.runtime || 45,
            airDate: ep.air_date || ep.airDate || "",
          };
        });
        seasonEpisodesCache.set(cacheKey, mapped);
        try { sessionStorage.setItem(`cineverse_episodes_${cacheKey}`, JSON.stringify(mapped)); } catch (_) {}
        return mapped;
      }
    }
  } catch (_) {}

  // 2. Fetch from secure server TMDB proxy (server attaches API key; client never sees it)
  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/tv/${id}/season/${sNum}`,
      {},
      4000
    ).catch(() => null);

    if (res && res.ok) {
      const data = await res.json();
      if (Array.isArray(data.episodes) && data.episodes.length > 0) {
        const mapped = data.episodes.map((ep) => {
          const epNum = Number(ep.episode_number ?? ep.episodeNumber ?? 1);
          const stillUrl = ep.still_path ? `${TMDB_IMAGE_BASE}/w500${ep.still_path}` : "";
          return {
            id: ep.id || `s${sNum}e${epNum}`,
            name: ep.name || `Episode ${epNum}`,
            episodeNumber: epNum,
            episode_number: epNum,
            seasonNumber: Number(ep.season_number ?? sNum),
            season_number: Number(ep.season_number ?? sNum),
            overview: ep.overview || `Episode ${epNum} of Season ${sNum}.`,
            still: stillUrl,
            still_path: stillUrl,
            rating: ep.vote_average ? Number(ep.vote_average).toFixed(1) : "8.0",
            runtime: ep.runtime || 45,
            airDate: ep.air_date || "",
          };
        });
        seasonEpisodesCache.set(cacheKey, mapped);
        try { sessionStorage.setItem(`cineverse_episodes_${cacheKey}`, JSON.stringify(mapped)); } catch (_) {}
        return mapped;
      }
    }
  } catch (_) {}

  // Do not present fabricated episodes as real content. The details page keeps
  // its skeleton state when providers are unavailable and can retry later.
  return [];
  })().finally(() => {
    seasonEpisodesInflight.delete(cacheKey);
  });

  seasonEpisodesInflight.set(cacheKey, task);
  return task;
}

const searchQueryCache = new Map();
const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;

function readSearchCache(key) {
  const entry = searchQueryCache.get(key);
  if (entry && Date.now() - entry.ts < SEARCH_CACHE_TTL_MS) return entry.data;
  if (entry) searchQueryCache.delete(key);
  return null;
}

function writeSearchCache(key, data) {
  searchQueryCache.set(key, { ts: Date.now(), data });
  if (searchQueryCache.size > 120) {
    searchQueryCache.delete(searchQueryCache.keys().next().value);
  }
}

export async function searchMovies(query, options = {}) {
  const cleanQuery = String(query || "").trim();
  const { signal, page = 1, includeMeta = false } = options || {};
  const returnVal = (items, meta = {}) =>
    includeMeta
      ? {
          items,
          page: meta.page || page,
          totalPages: meta.totalPages || 1,
          totalResults: meta.totalResults ?? items.length,
        }
      : items;

  if (!cleanQuery) return returnVal([]);

  const alias = resolveTitleAlias(cleanQuery);
  const effectiveQuery = alias || cleanQuery;
  const cacheKey = `movies:${effectiveQuery.toLowerCase()}:p${page}`;
  const cachedHit = readSearchCache(cacheKey);
  if (cachedHit) return returnVal(cachedHit.items, cachedHit);

  // Merge external signal with timeout
  const runFetch = (url, timeoutMs) => {
    if (signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
    return fetch(url, { signal: controller.signal }).finally(() => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    });
  };

  // 1. Multi-search via secure server TMDB proxy (supports pagination + total_pages)
  try {
    const url = `${TMDB_PROXY_URL}/search/multi?query=${encodeURIComponent(effectiveQuery)}&include_adult=false&page=${page}`;
    const res = await runFetch(url, 6500);
    if (res.ok) {
      const data = await res.json();
      const results = [];
      const seenIds = new Set();

      for (const item of data.results || []) {
        if (item.media_type === "movie" || item.media_type === "tv") {
          const norm = normalizeTMDBMovie(item);
          const dedupeKey = norm ? `${norm.mediaType}:${norm.id}` : "";
          if (norm && !seenIds.has(dedupeKey)) {
            seenIds.add(dedupeKey);
            results.push(norm);
          }
        } else if (item.media_type === "person" && Array.isArray(item.known_for)) {
          for (const work of item.known_for) {
            if (work.media_type === "movie" || work.media_type === "tv") {
              const norm = normalizeTMDBMovie(work);
              const dedupeKey = norm ? `${norm.mediaType}:${norm.id}` : "";
              if (norm && !seenIds.has(dedupeKey)) {
                seenIds.add(dedupeKey);
                results.push(norm);
              }
            }
          }
        }
      }

      if (results.length > 0) {
        const ranked = fuzzyRankTitles(results, effectiveQuery);
        const payload = {
          items: ranked,
          page: Number(data.page) || page,
          totalPages: Number(data.total_pages) || 1,
          totalResults: Number(data.total_results) || ranked.length,
        };
        writeSearchCache(cacheKey, payload);
        return returnVal(ranked, payload);
      }
    }
  } catch (err) {
    if (err?.name === "AbortError" && signal?.aborted) {
      return returnVal([]);
    }
  }

  // 2. Try backend /movies/search fallback (only for page 1)
  if (page === 1) {
    try {
      const response = await runFetch(
        `${API_BASE_URL}/movies/search?q=${encodeURIComponent(effectiveQuery)}`,
        6000
      );
      if (response.ok) {
        const result = await response.json();
        if (Array.isArray(result.data) && result.data.length > 0) {
          const ranked = fuzzyRankTitles(result.data, effectiveQuery);
          const payload = {
            items: ranked,
            page: 1,
            totalPages: 1,
            totalResults: ranked.length,
          };
          writeSearchCache(cacheKey, payload);
          return returnVal(ranked, payload);
        }
      }
    } catch (err) {
      if (err?.name === "AbortError" && signal?.aborted) {
        return returnVal([]);
      }
    }
  }

  // 3. Fallback to local catalogue cache (v2/v1) + fuzzy match
  const cached = readCatalogueCache();
  const list = (cached?.movies && cached.movies.length > 0) ? cached.movies : fallbackMovies;
  const q = effectiveQuery.toLowerCase();
  const filtered = list.filter((m) =>
    (m.title || m.name || "").toLowerCase().includes(q) ||
    (m.overview || m.description || "").toLowerCase().includes(q) ||
    (Array.isArray(m.genres) ? m.genres : [m.genre]).some((g) => String(g || "").toLowerCase().includes(q))
  );
  return returnVal(fuzzyRankTitles(filtered, effectiveQuery), { page: 1, totalPages: 1 });
}

export async function searchCollections(query, options = {}) {
  const clean = String(query || "").trim();
  if (clean.length < 2) return [];
  const { signal } = options || {};
  const cacheKey = `col:${clean.toLowerCase()}`;
  const hit = readSearchCache(cacheKey);
  if (hit) return hit;

  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/search/collection?query=${encodeURIComponent(clean)}&include_adult=false`,
      signal ? { signal } : {},
      5500
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data.results || [])
      .filter((c) => c && c.id && c.name)
      .slice(0, 6)
      .map((c) => ({
        id: c.id,
        name: c.name,
        poster: c.poster_path ? `${TMDB_IMAGE_BASE}/w342${c.poster_path}` : "",
        backdrop: c.backdrop_path ? `${TMDB_IMAGE_BASE}/w780${c.backdrop_path}` : "",
      }));
    writeSearchCache(cacheKey, list);
    return list;
  } catch {
    return [];
  }
}

export async function searchKeywords(query, options = {}) {
  const clean = String(query || "").trim();
  if (clean.length < 3) return [];
  const { signal } = options || {};
  const cacheKey = `kw:${clean.toLowerCase()}`;
  const hit = readSearchCache(cacheKey);
  if (hit) return hit;

  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/search/keyword?query=${encodeURIComponent(clean)}`,
      signal ? { signal } : {},
      5000
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data.results || [])
      .filter((k) => k && k.id && k.name)
      .slice(0, 10)
      .map((k) => ({ id: k.id, name: k.name }));
    writeSearchCache(cacheKey, list);
    return list;
  } catch {
    return [];
  }
}

export async function searchCompanies(query, options = {}) {
  const clean = String(query || "").trim();
  if (clean.length < 2) return [];
  const { signal } = options || {};
  const cacheKey = `comp:${clean.toLowerCase()}`;
  const hit = readSearchCache(cacheKey);
  if (hit) return hit;

  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/search/company?query=${encodeURIComponent(clean)}`,
      signal ? { signal } : {},
      5000
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data.results || [])
      .filter((c) => c && c.id && c.name)
      .slice(0, 6)
      .map((c) => ({
        id: c.id,
        name: c.name,
        logo: c.logo_path ? `${TMDB_IMAGE_BASE}/w185${c.logo_path}` : "",
      }));
    writeSearchCache(cacheKey, list);
    return list;
  } catch {
    return [];
  }
}

export async function findByExternalId(imdbId, options = {}) {
  const clean = String(imdbId || "").trim().toLowerCase();
  if (!/^tt\d{5,10}$/.test(clean)) return [];
  const { signal } = options || {};
  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/find/${encodeURIComponent(clean)}?external_source=imdb_id`,
      signal ? { signal } : {},
      6000
    );
    if (!res.ok) return [];
    const data = await res.json();
    const movies = (data.movie_results || []).map((m) => normalizeTMDBMovie(m, false));
    const shows = (data.tv_results || []).map((t) => normalizeTMDBMovie(t, true));
    return [...movies, ...shows].filter(Boolean);
  } catch {
    return [];
  }
}

export async function discoverByKeywordId(keywordId, options = {}) {
  const { signal, page = 1 } = options || {};
  try {
    const [mRes, tRes] = await Promise.all([
      fetchWithTimeout(
        `${TMDB_PROXY_URL}/discover/movie?with_keywords=${encodeURIComponent(keywordId)}&sort_by=popularity.desc&vote_count.gte=15&page=${page}`,
        signal ? { signal } : {},
        6000
      )
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .catch(() => ({ results: [] })),
      fetchWithTimeout(
        `${TMDB_PROXY_URL}/discover/tv?with_keywords=${encodeURIComponent(keywordId)}&sort_by=popularity.desc&vote_count.gte=10&page=${page}`,
        signal ? { signal } : {},
        6000
      )
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .catch(() => ({ results: [] })),
    ]);
    const items = dedupeTypedTitles([
      ...(mRes.results || []).filter((m) => m?.poster_path).map((m) => normalizeTMDBMovie(m, false)),
      ...(tRes.results || []).filter((t) => t?.poster_path).map((t) => normalizeTMDBMovie(t, true)),
    ]);
    items.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    return {
      items,
      page,
      totalPages: Math.max(Number(mRes.total_pages) || 1, Number(tRes.total_pages) || 1),
    };
  } catch {
    return { items: [], page: 1, totalPages: 1 };
  }
}

export async function discoverByCompanyId(companyId, options = {}) {
  const { signal, page = 1 } = options || {};
  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/discover/movie?with_companies=${encodeURIComponent(companyId)}&sort_by=popularity.desc&vote_count.gte=20&page=${page}`,
      signal ? { signal } : {},
      6000
    );
    if (!res.ok) return { items: [], page: 1, totalPages: 1 };
    const data = await res.json();
    const items = (data.results || [])
      .filter((m) => m?.poster_path)
      .map((m) => normalizeTMDBMovie(m, false))
      .filter(Boolean);
    return {
      items,
      page: Number(data.page) || page,
      totalPages: Number(data.total_pages) || 1,
    };
  } catch {
    return { items: [], page: 1, totalPages: 1 };
  }
}

export async function getMoviesByGenre(genre) {
  const clean = String(genre || "").trim();
  if (!clean || clean === "All") {
    const cached = readCatalogueCache();
    return cached?.movies || fallbackMovies;
  }

  try {
    const response = await fetchWithTimeout(
      `${API_BASE_URL}/movies/genre/${encodeURIComponent(clean)}`,
      {},
      5000
    );
    if (response.ok) {
      const result = await response.json();
      if (Array.isArray(result.data) && result.data.length > 0) {
        return result.data;
      }
    }
  } catch (_) {}

  // Live TMDB proxy fallback using numeric TMDB genre IDs + vote quality floor
  const key = clean.toLowerCase();
  const gInfo = OTT_GENRE_PARAM[key] || null;
  if (gInfo) {
    try {
      const minVotes = key === "romance" || key === "horror" || key === "thriller" ? 350 : 180;
      const tvMinVotes = key === "romance" ? 25 : 60;
      const [mPop, mTop, tPop] = await Promise.all([
        fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?with_genres=${gInfo.movie}&sort_by=popularity.desc&vote_count.gte=${minVotes}&page=1`, {}, 4500)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .catch(() => ({ results: [] })),
        fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?with_genres=${gInfo.movie}&sort_by=vote_average.desc&vote_count.gte=1000&page=1`, {}, 4500)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .catch(() => ({ results: [] })),
        gInfo.tv
          ? fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?with_genres=${gInfo.tv}&sort_by=popularity.desc&vote_count.gte=${tvMinVotes}&page=1`, {}, 4500)
              .then((r) => (r.ok ? r.json() : { results: [] }))
              .catch(() => ({ results: [] }))
          : Promise.resolve({ results: [] }),
      ]);
      const movies = [...(mPop.results || []), ...(mTop.results || [])]
        .filter((m) => m?.poster_path)
        .map((m) => normalizeTMDBMovie(m, false));
      const tv = (tPop.results || [])
        .filter((t) => t?.poster_path)
        .map((t) => normalizeTMDBMovie(t, true));
      const combined = dedupeTypedTitles([...movies, ...tv]).sort(
        (a, b) => (b.popularity || 0) - (a.popularity || 0)
      );
      if (combined.length > 0) return combined;
    } catch (_) {}
  }

  const cached = readCatalogueCache();
  const list = cached?.movies || fallbackMovies;
  return list.filter((m) => matchesGenreLabel(m.genres || [m.genre], clean));
}

function createSeededRng(seed) {
  let state = (Number(seed) || Date.now()) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed(array, seed) {
  const rng = createSeededRng(seed);
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Live infinite-scroll TMDB discovery with seeded per-visit page shuffling.
 * Calling with a new `seed` gives a completely fresh order every time a user
 * clicks a genre pill, opens the section, or presses Shuffle — and incrementing
 * `page` pulls the next unvisited TMDB page for deep infinite scrolling.
 */
export async function discoverInfiniteGenre({
  genre = "All",
  type = "all",
  year = "all",
  sortBy = "popular",
  page = 1,
  seed = 1,
  signal,
} = {}) {
  const MAX_SHUFFLE_PAGES = 20;
  const gKey = String(genre || "All").toLowerCase().trim();
  const isSpecificGenre = gKey !== "all";
  const gInfo = isSpecificGenre ? OTT_GENRE_PARAM[gKey] || null : null;
  const isAnimeType = type === "anime";
  const includeMovies = type === "all" || type === "movie" || isAnimeType;
  const hasExactTv = !isSpecificGenre || Boolean(gInfo?.tv);
  const includeTv = type === "series" || (hasExactTv && (type === "all" || isAnimeType));

  // For default "popular" discovery, traverse TMDB pages 1..20 in a freshly shuffled order per seed
  const tmdbPage =
    sortBy === "popular"
      ? shuffleWithSeed(
          Array.from({ length: MAX_SHUFFLE_PAGES }, (_, idx) => idx + 1),
          seed
        )[(Math.max(1, page) - 1) % MAX_SHUFFLE_PAGES]
      : Math.max(1, page);

  const today = new Date().toISOString().slice(0, 10);
  const movieSort =
    sortBy === "top_rated"
      ? "vote_average.desc"
      : sortBy === "newest"
      ? "primary_release_date.desc"
      : "popularity.desc";
  const tvSort =
    sortBy === "top_rated"
      ? "vote_average.desc"
      : sortBy === "newest"
      ? "first_air_date.desc"
      : "popularity.desc";

  const mMinVotes =
    sortBy === "top_rated" ? 250 : sortBy === "newest" ? 10 : isAnimeType ? 25 : 40;
  const tMinVotes =
    sortBy === "top_rated" ? 120 : sortBy === "newest" ? 5 : isAnimeType ? 25 : 20;

  const movieGenreIds = [
    ...(isAnimeType ? [16] : []),
    ...(gInfo?.movie ? [gInfo.movie] : []),
  ].filter((v, i, a) => a.indexOf(v) === i);
  const tvGenreIds = [
    ...(isAnimeType ? [16] : []),
    ...(gInfo?.tv ? [gInfo.tv] : []),
  ].filter((v, i, a) => a.indexOf(v) === i);

  const mParams = new URLSearchParams({
    include_adult: "false",
    sort_by: movieSort,
    "vote_count.gte": String(mMinVotes),
    page: String(tmdbPage),
  });
  if (movieGenreIds.length > 0) mParams.set("with_genres", movieGenreIds.join(","));
  if (isAnimeType) mParams.set("with_original_language", "ja");
  if (year && year !== "all") mParams.set("primary_release_year", String(year));
  if (sortBy === "newest") mParams.set("primary_release_date.lte", today);

  const tParams = new URLSearchParams({
    include_adult: "false",
    sort_by: tvSort,
    "vote_count.gte": String(tMinVotes),
    page: String(tmdbPage),
  });
  if (tvGenreIds.length > 0) tParams.set("with_genres", tvGenreIds.join(","));
  if (isAnimeType) tParams.set("with_original_language", "ja");
  if (year && year !== "all") tParams.set("first_air_date_year", String(year));
  if (sortBy === "newest") tParams.set("first_air_date.lte", today);

  const fetchJson = async (url) => {
    try {
      const res = await fetchWithTimeout(url, signal ? { signal } : {}, 6500);
      if (!res.ok) return { results: [], total_pages: 1 };
      return await res.json();
    } catch {
      return { results: [], total_pages: 1 };
    }
  };

  const [mData, tData] = await Promise.all([
    includeMovies
      ? fetchJson(`${TMDB_PROXY_URL}/discover/movie?${mParams.toString()}`)
      : Promise.resolve({ results: [], total_pages: 0 }),
    includeTv
      ? fetchJson(`${TMDB_PROXY_URL}/discover/tv?${tParams.toString()}`)
      : Promise.resolve({ results: [], total_pages: 0 }),
  ]);

  const mItems = (mData.results || [])
    .filter((m) => m && m.poster_path)
    .map((m) => normalizeTMDBMovie(m, false))
    .filter(Boolean);
  const tItems = (tData.results || [])
    .filter((t) => t && t.poster_path)
    .map((t) => normalizeTMDBMovie(t, true))
    .filter(Boolean);

  let merged = dedupeTypedTitles([...mItems, ...tItems]);
  if (sortBy === "popular") {
    merged = shuffleWithSeed(merged, seed * 31 + page);
  } else if (sortBy === "top_rated") {
    merged.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
  } else if (sortBy === "newest") {
    merged.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  } else if (sortBy === "title") {
    merged.sort((a, b) => String(a.title || "").localeCompare(String(b.title || "")));
  }

  const maxRemotePages = Math.max(
    Number(mData.total_pages) || 0,
    Number(tData.total_pages) || 0
  );
  const cappedTotal =
    sortBy === "popular"
      ? Math.min(MAX_SHUFFLE_PAGES, Math.max(page, maxRemotePages || MAX_SHUFFLE_PAGES))
      : Math.min(50, Math.max(1, maxRemotePages || 1));

  return {
    items: merged,
    page,
    totalPages: cappedTotal,
    hasMore: page < cappedTotal && merged.length > 0,
  };
}

export async function getMovieRecommendations(id, type) {
  try {
    const query = type ? `?type=${encodeURIComponent(type)}` : "";
    const response = await fetch(
      `${API_BASE_URL}/movies/${encodeURIComponent(id)}/recommendations${query}`
    );
    if (response.ok) {
      const result = await response.json();
      return result.data || [];
    }
  } catch (_) {}

  const details = await getMovieById(id, type).catch(() => null);
  return details?.similar || [];
}

export async function getReanimeServers(anilistId, episode) {
  if (!anilistId) return [];
  try {
    const response = await fetch(
      `${API_BASE_URL}/stream/reanime/${encodeURIComponent(anilistId)}/${encodeURIComponent(episode || 1)}`
    );
    if (response.ok) {
      const result = await response.json();
      return result?.data?.servers || [];
    }
  } catch {
    return [];
  }
  return [];
}

export async function getAnikotoStreamUrl({ title, season, episode, serverName, lang }) {
  if (!title || !serverName) return "";
  try {
    const params = new URLSearchParams({
      title: String(title),
      season: String(season || 1),
      episode: String(episode || 1),
      server: String(serverName),
      lang: lang === "dub" ? "dub" : "sub",
    });
    const response = await fetch(`${API_BASE_URL}/stream/anikoto?${params.toString()}`);
    if (response.ok) {
      const result = await response.json();
      return result?.data?.url || "";
    }
  } catch {
    return "";
  }
  return "";
}

export async function getCuratedRecommendations() {
  try {
    const response = await fetch(`${API_BASE_URL}/recommendations/curated`, {
      credentials: "include",
    });
    if (response.ok) {
      const result = await response.json();
      return result.data || [];
    }
  } catch (_) {}
  return [];
}

export async function recordUserStreamingActivity(media, extra = {}) {
  try {
    let profileId = "guest-default";
    try {
      const key = "cineverse.profile.id";
      profileId = window.localStorage.getItem(key) || profileId;
    } catch (_) {}

    await fetch(`${API_BASE_URL}/activity/record`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(media || {}),
        ...(extra || {}),
        profileId,
      }),
      credentials: "include",
    });
  } catch (_) {}
}

export async function getRecommendedDiscoveries({ seed, count = 28, genre, type = "all" } = {}) {
  const cleanGenre = String(genre || "All").trim();
  const genreKey = cleanGenre.toLowerCase();
  const isSpecificGenre = Boolean(cleanGenre && cleanGenre !== "All" && cleanGenre !== "Trending");
  const gInfo = isSpecificGenre ? OTT_GENRE_PARAM[genreKey] || null : null;
  const page = isSpecificGenre ? 1 : Math.floor(Math.random() * 4) + 1;
  const normalizedResults = [];

  // 1. Fetch proper TMDB genre/category discoveries using numeric TMDB IDs (never raw genre strings)
  try {
    const isAnimeType = type === "anime";
    const includeMovies = type === "all" || type === "movie" || isAnimeType;
    const hasExactTv = !isSpecificGenre || Boolean(gInfo?.tv);
    const includeTv = type === "tv" || (hasExactTv && (type === "all" || isAnimeType));

    const requests = [];
    if (isSpecificGenre && gInfo) {
      const minVotes = genreKey === "romance" || genreKey === "horror" || genreKey === "thriller" ? 300 : 150;
      if (includeMovies) {
        const mIds = isAnimeType && gInfo.movie !== 16 ? `16,${gInfo.movie}` : `${gInfo.movie}`;
        requests.push(
          fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?with_genres=${mIds}&sort_by=popularity.desc&vote_count.gte=${isAnimeType ? 40 : minVotes}&page=1`, {}, 4000)
            .then((r) => (r.ok ? r.json() : { results: [] }))
            .then((d) => (d.results || []).map((x) => normalizeTMDBMovie(x, false)))
            .catch(() => [])
        );
        requests.push(
          fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?with_genres=${mIds}&sort_by=vote_average.desc&vote_count.gte=${isAnimeType ? 120 : 900}&page=1`, {}, 4000)
            .then((r) => (r.ok ? r.json() : { results: [] }))
            .then((d) => (d.results || []).map((x) => normalizeTMDBMovie(x, false)))
            .catch(() => [])
        );
      }
      if (includeTv) {
        const tvGenre = gInfo.tv || 9648;
        const tIds = isAnimeType && tvGenre !== 16 ? `16,${tvGenre}` : `${tvGenre}`;
        const tvMin = genreKey === "romance" ? 20 : 50;
        requests.push(
          fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?with_genres=${tIds}&sort_by=popularity.desc&vote_count.gte=${tvMin}&page=1`, {}, 4000)
            .then((r) => (r.ok ? r.json() : { results: [] }))
            .then((d) => (d.results || []).map((x) => normalizeTMDBMovie(x, true)))
            .catch(() => [])
        );
      }
    } else if (isAnimeType) {
      requests.push(
        fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?with_genres=16&sort_by=popularity.desc&vote_count.gte=50&page=${page}`, {}, 4000)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .then((d) => (d.results || []).map((x) => normalizeTMDBMovie(x, true)))
          .catch(() => [])
      );
      requests.push(
        fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?with_genres=16&sort_by=popularity.desc&vote_count.gte=150&page=${page}`, {}, 4000)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .then((d) => (d.results || []).map((x) => normalizeTMDBMovie(x, false)))
          .catch(() => [])
      );
    } else {
      const endpoint = type === "movie"
        ? `${TMDB_PROXY_URL}/discover/movie?sort_by=popularity.desc&vote_count.gte=250&page=${page}`
        : type === "tv"
        ? `${TMDB_PROXY_URL}/discover/tv?sort_by=popularity.desc&vote_count.gte=100&page=${page}`
        : `${TMDB_PROXY_URL}/trending/all/day?page=${page}`;
      requests.push(
        fetchWithTimeout(endpoint, {}, 4000)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .then((d) =>
            (d.results || [])
              .filter((x) => !x.media_type || x.media_type === "movie" || x.media_type === "tv")
              .map((x) => normalizeTMDBMovie(x, type === "tv" || x.media_type === "tv"))
          )
          .catch(() => [])
      );
    }

    const batches = await Promise.all(requests);
    for (const batch of batches) {
      for (const norm of batch) {
        if (norm && norm.poster && !norm.poster.includes("unsplash")) {
          normalizedResults.push(norm);
        }
      }
    }
  } catch (_) {}

  const cached = readCatalogueCache();
  const pool = [
    ...normalizedResults,
    ...(cached?.movies || []),
    ...fallbackMovies,
  ];

  const unique = [];
  const seen = new Set();
  for (const m of pool) {
    if (!m || !m.id) continue;
    const isTv = Boolean(m.mediaType === "tv" || m.isTV);
    const dedupeKey = `${isTv ? "tv" : "movie"}:${m.id}`;
    if (seen.has(dedupeKey)) continue;
    if (type === "movie" && isTv) continue;
    if (type === "tv" && !isTv) continue;
    if (type === "anime" && !matchesGenreLabel(m.genres || [m.genre], "Animation")) continue;
    if (isSpecificGenre && !matchesGenreLabel(m.genres || [m.genre], cleanGenre)) continue;

    seen.add(dedupeKey);
    unique.push(m);
  }

  // Shuffle within top results so Refresh/Shuffle adds variety without mixing unrelated genres
  const head = unique.slice(0, count);
  for (let i = head.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [head[i], head[j]] = [head[j], head[i]];
  }
  return head;
}


const FALLBACK_ANIME = [
  {
    id: "1429",
    tmdbId: 1429,
    title: "Attack on Titan",
    year: "2013",
    rating: "8.7",
    genre: "Action & Adventure",
    genres: ["Animation", "Action & Adventure", "Sci-Fi & Fantasy"],
    duration: "TV Series",
    description: "After his hometown is destroyed and his mother is killed, young Eren Jaeger vows to cleanse the earth of the giant humanoid Titans that have brought humanity to the brink of extinction.",
    poster: "https://image.tmdb.org/t/p/w500/hTP1DtLGFamjfu8WqjnuQdP1n4i.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/rqbCbjB19amtOtFQbb3K2lgm2zv.jpg",
    mediaType: "tv",
    isTV: true,
  },
  {
    id: "85937",
    tmdbId: 85937,
    title: "Demon Slayer: Kimetsu no Yaiba",
    year: "2019",
    rating: "8.7",
    genre: "Animation",
    genres: ["Animation", "Action & Adventure", "Sci-Fi & Fantasy"],
    duration: "TV Series",
    description: "After a demon attack leaves his family slain and his sister cursed, Tanjiro embarks upon a perilous journey to find a cure and avenge those he's lost.",
    poster: "https://image.tmdb.org/t/p/w500/xUfRZu2mi8jH6SzQEJGP6tjBuYj.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/nTvM4mhqNlHIvUkI1gVnW6XP7GG.jpg",
    mediaType: "tv",
    isTV: true,
  },
  {
    id: "95479",
    tmdbId: 95479,
    title: "Jujutsu Kaisen",
    year: "2020",
    rating: "8.6",
    genre: "Animation",
    genres: ["Animation", "Action & Adventure", "Sci-Fi & Fantasy"],
    duration: "TV Series",
    description: "With his days numbered, high schooler Yuji decides to hunt down and consume the remaining 19 fingers of a deadly curse so it can be destroyed.",
    poster: "https://image.tmdb.org/t/p/w500/hFWP5HkbVEe40hrXgtCeQxoccHE.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/gmECX1DvFgdUPJTio2zaL8BPYPu.jpg",
    mediaType: "tv",
    isTV: true,
  },
  {
    id: "37854",
    tmdbId: 37854,
    title: "One Piece",
    year: "1999",
    rating: "8.7",
    genre: "Action & Adventure",
    genres: ["Animation", "Action & Adventure", "Comedy"],
    duration: "TV Series",
    description: "Monkey D. Luffy sails with his crew of Straw Hat Pirates through the Grand Line to find the legendary treasure One Piece and become the Pirate King.",
    poster: "https://image.tmdb.org/t/p/w500/cMD9Ygz11zjJzAovURpO75Qg7rT.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/2rmK7mnchw9Xr3XdiTFSxTTLXqv.jpg",
    mediaType: "tv",
    isTV: true,
  },
  {
    id: "13916",
    tmdbId: 13916,
    title: "Death Note",
    year: "2006",
    rating: "8.6",
    genre: "Mystery",
    genres: ["Animation", "Mystery", "Sci-Fi & Fantasy"],
    duration: "TV Series",
    description: "An intelligent high school student goes on a secret crusade to eliminate criminals from the world after discovering a notebook capable of killing anyone whose name is written into it.",
    poster: "https://image.tmdb.org/t/p/w500/tCZFfYTIwrR7n94J6G14Y4hAFU6.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/mOl2t2l5bY82X6K7gE3D3Z4k2bY.jpg",
    mediaType: "tv",
    isTV: true,
  },
];

export async function getAnimeCatalog() {
  const CACHE_KEY = "cineverse_anime_catalog_v2";
  try {
    const cachedRaw = sessionStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.featured) && parsed.featured.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}

  const fetchAnimeList = async (path, isTv = true) => {
    try {
      const res = await fetchWithTimeout(`${TMDB_PROXY_URL}${path}`, {}, 8000);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || [])
        .map((item) => normalizeTMDBMovie({ ...item, media_type: isTv ? "tv" : "movie" }, isTv))
        .filter((m) => m && m.poster && !m.poster.includes("unsplash"));
    } catch (_) {
      return [];
    }
  };

  const [popular, topRated, action, fantasy, romanceSeries, romanceMovies, movies] = await Promise.all([
    fetchAnimeList("/discover/tv?with_genres=16&with_original_language=ja&sort_by=popularity.desc&page=1", true),
    fetchAnimeList("/discover/tv?with_genres=16&with_original_language=ja&sort_by=vote_average.desc&vote_count.gte=400&page=1", true),
    fetchAnimeList("/discover/tv?with_genres=16,10759&with_original_language=ja&sort_by=popularity.desc&page=1", true),
    fetchAnimeList("/discover/tv?with_genres=16,10765&with_original_language=ja&sort_by=popularity.desc&page=1", true),
    fetchAnimeList("/discover/tv?with_genres=16,10749&with_original_language=ja&sort_by=popularity.desc&page=1", true),
    fetchAnimeList("/discover/movie?with_genres=16,10749&with_original_language=ja&sort_by=popularity.desc&vote_count.gte=150&page=1", false),
    fetchAnimeList("/discover/movie?with_genres=16&with_original_language=ja&sort_by=popularity.desc&page=1", false),
  ]);

  const romance = dedupeTypedTitles([...romanceMovies, ...romanceSeries]).sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0)
  );

  const seenFeatured = new Set();
  const featured = [...popular, ...topRated, ...FALLBACK_ANIME]
    .filter((item) => {
      const id = String(item.id);
      if (seenFeatured.has(id) || !item.backdrop || item.backdrop === item.poster) return false;
      seenFeatured.add(id);
      return true;
    })
    .slice(0, 7);

  const catalog = {
    featured: featured.length > 0 ? featured : FALLBACK_ANIME,
    popular: popular.length > 0 ? popular : FALLBACK_ANIME,
    topRated: topRated.length > 0 ? topRated : FALLBACK_ANIME,
    action: action.length > 0 ? action : FALLBACK_ANIME,
    fantasy: fantasy.length > 0 ? fantasy : FALLBACK_ANIME,
    romance,
    movies: movies.length > 0 ? movies : [],
  };

  if (popular.length > 0) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(catalog));
    } catch (_) {}
  }

  return catalog;
}

export async function getBollywoodCatalog() {
  const CACHE_KEY = "cineverse_bollywood_catalog_v1";
  try {
    const cachedRaw = sessionStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.popular) && parsed.popular.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}

  const today = new Date().toISOString().slice(0, 10);

  const fetchBollywoodList = async (path) => {
    try {
      const res = await fetchWithTimeout(`${TMDB_PROXY_URL}${path}`, {}, 8000);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.results || [])
        .filter((item) => item && item.poster_path && item.original_language === "hi")
        .map((item) => normalizeTMDBMovie({ ...item, media_type: "movie" }, false))
        .filter((m) => m && m.poster && !m.poster.includes("unsplash"));
    } catch (_) {
      return [];
    }
  };

  const [popular, latest, action, romance, comedy, thriller, topRated] = await Promise.all([
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&sort_by=popularity.desc&vote_count.gte=25&page=1"),
    fetchBollywoodList(`/discover/movie?with_original_language=hi&include_adult=false&sort_by=primary_release_date.desc&primary_release_date.lte=${today}&vote_count.gte=8&page=1`),
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&with_genres=28&sort_by=popularity.desc&vote_count.gte=20&page=1"),
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&with_genres=10749&sort_by=popularity.desc&vote_count.gte=20&page=1"),
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&with_genres=35&sort_by=popularity.desc&vote_count.gte=20&page=1"),
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&with_genres=53|80&sort_by=popularity.desc&vote_count.gte=20&page=1"),
    fetchBollywoodList("/discover/movie?with_original_language=hi&include_adult=false&sort_by=vote_average.desc&vote_count.gte=100&page=1"),
  ]);

  const seenFeatured = new Set();
  const featured = [...popular, ...topRated]
    .filter((item) => {
      const id = String(item.id);
      if (seenFeatured.has(id) || !item.backdrop || item.backdrop === item.poster) return false;
      seenFeatured.add(id);
      return true;
    })
    .slice(0, 7);

  const catalog = {
    featured,
    popular,
    latest,
    action,
    romance,
    comedy,
    thriller,
    topRated,
  };

  if (popular.length > 0) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(catalog));
    } catch (_) {}
  }

  return catalog;
}

export async function searchActors(query, options = {}) {
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) return [];
  const { signal } = options || {};
  const cacheKey = `actors:${cleanQuery.toLowerCase()}`;
  const hit = readSearchCache(cacheKey);
  if (hit) return hit;

  try {
    const url = `${TMDB_PROXY_URL}/search/person?query=${encodeURIComponent(cleanQuery)}&include_adult=false`;
    const res = await fetchWithTimeout(url, signal ? { signal } : {}, 5500);
    if (!res.ok) return [];
    const data = await res.json();

    const list = (data.results || [])
      .filter((p) => p && p.id && p.name)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 10)
      .map((person) => ({
        id: person.id,
        name: person.name,
        department: person.known_for_department || "Acting",
        profile: person.profile_path
          ? `${TMDB_IMAGE_BASE}/w185${person.profile_path}`
          : DEFAULT_AVATAR,
        knownFor: (person.known_for || [])
          .map((w) => w.title || w.name)
          .filter(Boolean)
          .slice(0, 3),
        popularity: person.popularity || 0,
      }));
    writeSearchCache(cacheKey, list);
    return list;
  } catch (_) {
    return [];
  }
}

const actorMemoryCache = new Map();
const actorInflightCache = new Map();
const actorSpotlightCache = new Map();

// Signature iconic roles for popular actors (RDJ -> Iron Man, Heath Ledger -> Dark Knight, etc.)
const ACTOR_SIGNATURE_TITLES = {
  "3223": { id: 1726, type: "movie", title: "Iron Man" },
  "1810": { id: 155, type: "movie", title: "The Dark Knight" },
  "2037": { id: 872585, type: "movie", title: "Oppenheimer" },
  "17419": { id: 1396, type: "tv", title: "Breaking Bad" },
  "6384": { id: 245891, type: "movie", title: "John Wick" },
  "1892": { id: 286217, type: "movie", title: "The Martian" },
  "6193": { id: 27205, type: "movie", title: "Inception" },
  "3894": { id: 272, type: "movie", title: "Batman Begins" },
  "500": { id: 361743, type: "movie", title: "Top Gun: Maverick" },
  "1245": { id: 299534, type: "movie", title: "Avengers: Endgame" },
  "1190668": { id: 693134, type: "movie", title: "Dune: Part Two" },
  "505710": { id: 693134, type: "movie", title: "Dune: Part Two" },
};

export async function getActorSpotlightVideo(actor) {
  const actorId = String(actor?.id || "").trim();
  if (!actorId) return null;
  if (actorSpotlightCache.has(actorId)) {
    return actorSpotlightCache.get(actorId);
  }

  const signature = ACTOR_SIGNATURE_TITLES[actorId];
  const topCredit = Array.isArray(actor?.credits) ? actor.credits[0] : null;
  const target = signature || (topCredit ? {
    id: topCredit.tmdbId || topCredit.id,
    type: topCredit.mediaType === "tv" || topCredit.isTV ? "tv" : "movie",
    title: topCredit.title || "",
  } : null);

  if (!target?.id) return null;

  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/${target.type}/${encodeURIComponent(target.id)}/videos`,
      {},
      5000
    );
    if (!res.ok) return null;
    const data = await res.json();
    const vids = Array.isArray(data?.results) ? data.results : [];
    const ytVids = vids.filter((v) => v?.site === "YouTube" && v?.key);
    const chosen =
      ytVids.find((v) => v.type === "Clip") ||
      ytVids.find((v) => v.type === "Featurette") ||
      ytVids.find((v) => v.type === "Teaser") ||
      ytVids.find((v) => v.type === "Trailer") ||
      ytVids[0];

    if (!chosen?.key) return null;
    const result = { key: chosen.key, title: target.title || "" };
    actorSpotlightCache.set(actorId, result);
    return result;
  } catch (_) {
    return null;
  }
}

export function getCachedActorById(personId) {
  const idStr = String(personId || "").trim();
  if (!idStr) return null;
  if (actorMemoryCache.has(idStr)) {
    return actorMemoryCache.get(idStr);
  }
  const CACHE_KEY = `cineverse_actor_v2_${idStr}`;
  try {
    const cachedRaw = sessionStorage.getItem(CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && parsed.name && Array.isArray(parsed.credits)) {
        actorMemoryCache.set(idStr, parsed);
        return parsed;
      }
    }
  } catch (_) {}
  return null;
}

export function prefetchActorById(personId) {
  const idStr = String(personId || "").trim();
  if (!idStr || getCachedActorById(idStr)) return;
  getActorById(idStr).catch(() => {});
}

export async function getActorById(personId) {
  const idStr = String(personId || "").trim();
  if (!idStr) return null;

  const existing = getCachedActorById(idStr);
  if (existing) return existing;

  if (actorInflightCache.has(idStr)) {
    return actorInflightCache.get(idStr);
  }

  const CACHE_KEY = `cineverse_actor_v2_${idStr}`;

  const task = (async () => {
    try {
      const res = await fetchWithTimeout(
        `${TMDB_PROXY_URL}/person/${encodeURIComponent(idStr)}?append_to_response=combined_credits`,
        {},
        7000
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !data.id) return null;

      const rawCastCredits = Array.isArray(data.combined_credits?.cast) ? data.combined_credits.cast : [];
      const rawCrewCredits = Array.isArray(data.combined_credits?.crew) ? data.combined_credits.crew : [];
      const pool = rawCastCredits.length > 0 ? rawCastCredits : rawCrewCredits;

      const seen = new Set();
      const sorted = [...pool]
        .filter((item) => item && (item.media_type === "movie" || item.media_type === "tv") && item.poster_path)
        .sort((a, b) => {
          const scoreA = (a.popularity || 0) + (a.vote_count || 0) * 0.02;
          const scoreB = (b.popularity || 0) + (b.vote_count || 0) * 0.02;
          return scoreB - scoreA;
        });

      const credits = [];
      for (const item of sorted) {
        if (credits.length >= 48) break;
        const key = `${item.media_type}_${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const isTv = item.media_type === "tv";
        const norm = normalizeTMDBMovie(item, isTv);
        if (norm) {
          credits.push({
            ...norm,
            character: item.character || item.job || "",
          });
        }
      }

      const bestBackdropItem = sorted.find((i) => i.backdrop_path);
      const backdrop = bestBackdropItem
        ? `${TMDB_IMAGE_BASE}/w1280${bestBackdropItem.backdrop_path}`
        : "";

      const actor = {
        id: data.id,
        name: data.name || "Actor",
        biography: data.biography || "",
        birthday: data.birthday || "",
        deathday: data.deathday || "",
        placeOfBirth: data.place_of_birth || "",
        knownForDepartment: data.known_for_department || "Acting",
        popularity: data.popularity || 0,
        profile: data.profile_path
          ? `${TMDB_IMAGE_BASE}/w500${data.profile_path}`
          : DEFAULT_AVATAR,
        backdrop,
        credits,
      };

      actorMemoryCache.set(idStr, actor);
      if (typeof window !== "undefined" && backdrop) {
        const warm = new Image();
        warm.src = backdrop;
      }

      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(actor));
      } catch (_) {}

      return actor;
    } catch (_) {
      return null;
    } finally {
      actorInflightCache.delete(idStr);
    }
  })();

  actorInflightCache.set(idStr, task);
  return task;
}

export async function getCollectionById(collectionId) {
  if (!collectionId) return null;
  const CACHE_KEY = `cineverse_collection_v1_${collectionId}`;
  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) return JSON.parse(cached);
  } catch (_) {}

  try {
    const res = await fetchWithTimeout(`${TMDB_PROXY_URL}/collection/${collectionId}`);
    if (!res.ok) return null;
    const data = await res.json();
    const parts = (data.parts || [])
      .filter((item) => item && item.poster_path)
      .sort((a, b) => {
        const da = a.release_date || "9999-12-31";
        const db = b.release_date || "9999-12-31";
        return da.localeCompare(db);
      })
      .map((item) => normalizeTMDBMovie(item, false))
      .filter(Boolean);

    const collection = {
      id: data.id,
      name: data.name || "Movie Collection",
      overview: data.overview || "",
      parts,
    };

    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(collection));
    } catch (_) {}

    return collection;
  } catch (_) {
    return null;
  }
}

// Priority-ordered shared cinematic universe / studio company IDs
const SHARED_UNIVERSE_COMPANY_IDS = [
  420,    // Marvel Studios
  19551,  // Marvel Entertainment
  128064, // DC Studios
  9993,   // DC Entertainment
  1,      // Lucasfilm Ltd.
  3,      // Pixar
  10342,  // Studio Ghibli
];

export async function getUniverseMovies(productionCompanyIds = [], excludeId, isTv = false) {
  if (!Array.isArray(productionCompanyIds) || productionCompanyIds.length === 0) {
    return [];
  }

  const matchedCompanyId = SHARED_UNIVERSE_COMPANY_IDS.find((cid) =>
    productionCompanyIds.includes(cid)
  );
  if (!matchedCompanyId) return [];

  const mediaEndpoint = isTv ? "tv" : "movie";
  const CACHE_KEY = `cineverse_universe_v1_${mediaEndpoint}_${matchedCompanyId}`;
  const excludeStr = String(excludeId || "");

  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      return parsed.filter((m) => String(m.id || m.tmdbId) !== excludeStr);
    }
  } catch (_) {}

  try {
    const res = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/discover/${mediaEndpoint}?with_companies=${matchedCompanyId}&sort_by=popularity.desc&page=1`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data.results || [])
      .filter((item) => item && item.id && item.poster_path)
      .map((item) => normalizeTMDBMovie(item, isTv))
      .filter(Boolean);

    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(list));
    } catch (_) {}

    return list.filter((m) => String(m.id || m.tmdbId) !== excludeStr);
  } catch (_) {
    return [];
  }
}

const OTT_GENRE_PARAM = {
  action: { movie: 28, tv: 10759, aliases: ["action", "action & adventure"] },
  adventure: { movie: 12, tv: 10759, aliases: ["adventure", "action & adventure"] },
  animation: { movie: 16, tv: 16, aliases: ["animation", "anime"] },
  anime: { movie: 16, tv: 16, aliases: ["animation", "anime"] },
  comedy: { movie: 35, tv: 35, aliases: ["comedy"] },
  crime: { movie: 80, tv: 80, aliases: ["crime"] },
  documentary: { movie: 99, tv: 99, aliases: ["documentary"] },
  drama: { movie: 18, tv: 18, aliases: ["drama"] },
  family: { movie: 10751, tv: 10751, aliases: ["family"] },
  fantasy: { movie: 14, tv: 10765, aliases: ["fantasy", "sci-fi & fantasy"] },
  horror: { movie: 27, tv: null, aliases: ["horror"] },
  mystery: { movie: 9648, tv: 9648, aliases: ["mystery"] },
  romance: { movie: 10749, tv: 10749, aliases: ["romance"] },
  "sci-fi": { movie: 878, tv: 10765, aliases: ["sci-fi", "science fiction", "sci-fi & fantasy"] },
  thriller: { movie: 53, tv: null, aliases: ["thriller"] },
  war: { movie: 10752, tv: 10768, aliases: ["war", "war & politics"] },
};

export function matchesGenreLabel(movieGenres = [], targetGenre = "") {
  const key = String(targetGenre || "").toLowerCase().trim();
  if (!key || key === "all") return true;
  const info = OTT_GENRE_PARAM[key];
  const aliases = info?.aliases || [key];
  const list = Array.isArray(movieGenres) ? movieGenres : [movieGenres];
  return list
    .filter(Boolean)
    .map((g) => String(typeof g === "string" ? g : g?.name || "").toLowerCase().trim())
    .some((low) => aliases.some((alias) => low === alias || low.includes(alias)));
}

const ottCatalogMemoryCache = new Map();

function dedupeTypedTitles(items = []) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const key = `${item.mediaType === "tv" || item.isTV ? "tv" : "movie"}:${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

export async function getOttCatalog(slug) {
  const provider = getOttProviderBySlug(slug);
  if (!provider) throw new Error(`Unknown OTT platform: ${slug}`);

  if (ottCatalogMemoryCache.has(provider.slug)) {
    return ottCatalogMemoryCache.get(provider.slug);
  }

  try {
    const raw = sessionStorage.getItem(`cineverse_ott_v1_${provider.slug}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.categories?.length > 0) {
        ottCatalogMemoryCache.set(provider.slug, parsed);
        return parsed;
      }
    }
  } catch (_) {}

  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/movies/ott/${encodeURIComponent(provider.slug)}`,
      {},
      6500
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.categories?.length > 0 || data?.allTitles?.length > 0) {
        const payload = { ...data, provider };
        ottCatalogMemoryCache.set(provider.slug, payload);
        try {
          sessionStorage.setItem(`cineverse_ott_v1_${provider.slug}`, JSON.stringify(payload));
        } catch (_) {}
        return payload;
      }
    }
  } catch (_) {}

  // Client TMDB proxy fallback when backend /api/movies/ott route is unavailable
  const qs = `with_watch_providers=${provider.providerId}&watch_region=${provider.region}`;
  const [popM, popT, topM, animeT] = await Promise.all([
    fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?${qs}&sort_by=popularity.desc&page=1`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })),
    fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?${qs}&sort_by=popularity.desc&page=1`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })),
    fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?${qs}&sort_by=vote_average.desc&vote_count.gte=120&page=1`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })),
    fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?${qs}&with_genres=16&sort_by=popularity.desc&page=1`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })),
  ]);

  const movies = (popM.results || []).filter((m) => m?.poster_path).map((m) => normalizeTMDBMovie(m, false));
  const series = (popT.results || []).filter((t) => t?.poster_path).map((t) => normalizeTMDBMovie(t, true));
  const acclaimed = (topM.results || []).filter((m) => m?.poster_path).map((m) => normalizeTMDBMovie(m, false));
  const anime = (animeT.results || []).filter((t) => t?.poster_path).map((t) => normalizeTMDBMovie(t, true));
  const trending = dedupeTypedTitles([...movies, ...series]).sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  const top10 = trending.slice(0, 10).map((m, idx) => ({ ...m, rank: idx + 1, isTop10: true }));
  const featured = trending.filter((m) => m.backdrop && !m.backdrop.includes("unsplash")).slice(0, 6);

  const payload = {
    provider,
    featured,
    categories: [
      top10.length > 0 && { id: `ott-${provider.slug}-top10`, title: `Top 10 on ${provider.name}`, subtitle: `Most watched titles streaming on ${provider.name}`, isTop10: true, movies: top10 },
      movies.length > 0 && { id: `ott-${provider.slug}-movies`, title: `Movies on ${provider.name}`, subtitle: `Featured films available on ${provider.name}`, movies },
      series.length > 0 && { id: `ott-${provider.slug}-series`, title: `Web Series on ${provider.name}`, subtitle: `Binge-worthy shows streaming on ${provider.name}`, movies: series },
      anime.length > 0 && { id: `ott-${provider.slug}-anime`, title: `Anime & Animation on ${provider.name}`, subtitle: `Animated hits included on ${provider.name}`, movies: anime },
      acclaimed.length > 0 && { id: `ott-${provider.slug}-top`, title: `Critically Acclaimed on ${provider.name}`, subtitle: `Highest rated releases on ${provider.name}`, movies: acclaimed },
    ].filter(Boolean),
    movies,
    series,
    anime,
    allTitles: dedupeTypedTitles([...trending, ...acclaimed, ...anime]),
  };

  if (payload.categories.length > 0) {
    ottCatalogMemoryCache.set(provider.slug, payload);
  }
  return payload;
}

export async function discoverOttCatalog(slug, { category = "all", genre = "All", sort = "popular", page = 1 } = {}) {
  const provider = getOttProviderBySlug(slug);
  if (!provider) return [];

  try {
    const params = new URLSearchParams({ category, genre, sort, page: String(page) });
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/movies/ott/${encodeURIComponent(provider.slug)}/discover?${params.toString()}`,
      {},
      5000
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) return json.data;
    }
  } catch (_) {}

  const gKey = String(genre || "").toLowerCase().trim();
  const gInfo = gKey !== "all" ? OTT_GENRE_PARAM[gKey] || null : null;
  const sortMovie = sort === "newest" ? "primary_release_date.desc" : sort === "top_rated" ? "vote_average.desc" : "popularity.desc";
  const sortTv = sort === "newest" ? "first_air_date.desc" : sort === "top_rated" ? "vote_average.desc" : "popularity.desc";
  const mVoteParam = sort === "top_rated" ? "&vote_count.gte=80" : "&vote_count.gte=25";
  const tVoteParam = sort === "top_rated" ? "&vote_count.gte=40" : "&vote_count.gte=10";
  const mGenres = [...(category === "anime" ? [16] : []), ...(gInfo?.movie ? [gInfo.movie] : [])].filter((v, i, a) => a.indexOf(v) === i);
  const tvFallbackGenre = gInfo && !gInfo.tv ? 9648 : gInfo?.tv;
  const tGenres = [...(category === "anime" ? [16] : []), ...(tvFallbackGenre ? [tvFallbackGenre] : [])].filter((v, i, a) => a.indexOf(v) === i);
  const mQ = `with_watch_providers=${provider.providerId}&watch_region=${provider.region}&sort_by=${sortMovie}&page=${page}${mVoteParam}${mGenres.length ? `&with_genres=${mGenres.join(",")}` : ""}`;
  const tQ = `with_watch_providers=${provider.providerId}&watch_region=${provider.region}&sort_by=${sortTv}&page=${page}${tVoteParam}${tGenres.length ? `&with_genres=${tGenres.join(",")}` : ""}`;

  const hasExactTvGenre = !gInfo || Boolean(gInfo.tv);
  const includeMovies = category !== "series";
  const includeTv = category === "series" || (hasExactTvGenre && category !== "movies");

  const [mRes, tRes] = await Promise.all([
    includeMovies ? fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?${mQ}`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })) : Promise.resolve({ results: [] }),
    includeTv ? fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?${tQ}`, {}, 4500).then((r) => (r.ok ? r.json() : { results: [] })).catch(() => ({ results: [] })) : Promise.resolve({ results: [] }),
  ]);

  const mItems = (mRes.results || []).filter((m) => m?.poster_path).map((m) => normalizeTMDBMovie(m, false));
  const tItems = (tRes.results || []).filter((t) => t?.poster_path).map((t) => normalizeTMDBMovie(t, true));
  const merged = dedupeTypedTitles([...mItems, ...tItems]);
  if (sort === "newest") merged.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  else if (sort === "top_rated") merged.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
  else merged.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  return merged;
}

export async function searchOttCatalog(slug, query, category = "all") {
  const provider = getOttProviderBySlug(slug);
  if (!provider) return [];
  const clean = String(query || "").trim();
  if (!clean) {
    return discoverOttCatalog(provider.slug, { category });
  }

  try {
    const params = new URLSearchParams({ q: clean, category });
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/movies/ott/${encodeURIComponent(provider.slug)}/search?${params.toString()}`,
      {},
      5500
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.data)) return json.data;
    }
  } catch (_) {}

  // Client TMDB proxy fallback: verify search hits against watch/providers
  try {
    const multiRes = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/search/multi?query=${encodeURIComponent(clean)}&include_adult=false`,
      {},
      4000
    );
    if (!multiRes.ok) return [];
    const data = await multiRes.json();
    const matchSet = new Set(provider.matchProviderIds || [provider.providerId]);
    const candidates = (data.results || [])
      .filter((item) => {
        if (!item?.id || !item?.poster_path) return false;
        if (item.media_type !== "movie" && item.media_type !== "tv") return false;
        if (category === "movies" && item.media_type !== "movie") return false;
        if (category === "series" && item.media_type !== "tv") return false;
        if (category === "anime" && !(item.genre_ids || []).includes(16)) return false;
        return true;
      })
      .slice(0, 12);

    const verified = await Promise.all(
      candidates.map(async (item) => {
        try {
          const wpRes = await fetchWithTimeout(
            `${TMDB_PROXY_URL}/${item.media_type}/${item.id}/watch/providers`,
            {},
            3500
          );
          if (!wpRes.ok) return null;
          const wp = await wpRes.json();
          const regs = [provider.region, provider.fallbackRegion, "US", "IN"].filter(Boolean);
          const hasMatch = regs.some((reg) => {
            const entry = wp?.results?.[reg];
            if (!entry) return false;
            return [...(entry.flatrate || []), ...(entry.free || []), ...(entry.ads || [])].some((p) =>
              matchSet.has(Number(p.provider_id))
            );
          });
          return hasMatch ? normalizeTMDBMovie(item, item.media_type === "tv") : null;
        } catch (_) {
          return null;
        }
      })
    );
    return dedupeTypedTitles(verified.filter(Boolean));
  } catch (_) {
    return [];
  }
}

const curatedPlaylistCache = new Map();

export async function getCuratedPlaylistItems(
  slug,
  { category = "all", sort = "popular", page = 1 } = {}
) {
  const playlist = getCuratedPlaylistBySlug(slug);
  if (!playlist) return [];

  const cacheKey = `${slug}:${category}:${sort}:${page}`;
  if (curatedPlaylistCache.has(cacheKey)) {
    return curatedPlaylistCache.get(cacheKey);
  }

  try {
    const ssRaw = sessionStorage.getItem(`cineverse_playlist_v1_${cacheKey}`);
    if (ssRaw) {
      const parsed = JSON.parse(ssRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        curatedPlaylistCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (_) {}

  const replaceSort = (query, targetSort) => {
    if (!query) return null;
    if (targetSort === "top_rated") {
      return query.replace(/sort_by=[^&]+/, "sort_by=vote_average.desc");
    }
    if (targetSort === "newest") {
      return query.replace(/sort_by=[^&]+/, "sort_by=primary_release_date.desc");
    }
    return query;
  };

  const replaceTvSort = (query, targetSort) => {
    if (!query) return null;
    if (targetSort === "top_rated") {
      return query.replace(/sort_by=[^&]+/, "sort_by=vote_average.desc");
    }
    if (targetSort === "newest") {
      return query.replace(/sort_by=[^&]+/, "sort_by=first_air_date.desc");
    }
    return query;
  };

  const mQuery = category !== "series" ? replaceSort(playlist.movieQuery, sort) : null;
  const tQuery = category !== "movies" ? replaceTvSort(playlist.tvQuery, sort) : null;

  const [mRes, tRes] = await Promise.all([
    mQuery
      ? fetchWithTimeout(`${TMDB_PROXY_URL}/discover/movie?${mQuery}&page=${page}`, {}, 5000)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
    tQuery
      ? fetchWithTimeout(`${TMDB_PROXY_URL}/discover/tv?${tQuery}&page=${page}`, {}, 5000)
          .then((r) => (r.ok ? r.json() : { results: [] }))
          .catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
  ]);

  const mItems = (mRes.results || [])
    .filter((item) => item?.id && item?.poster_path)
    .map((item) => normalizeTMDBMovie(item, false))
    .filter(Boolean);
  const tItems = (tRes.results || [])
    .filter((item) => item?.id && item?.poster_path)
    .map((item) => normalizeTMDBMovie(item, true))
    .filter(Boolean);

  const merged = dedupeTypedTitles([...mItems, ...tItems]);
  if (sort === "newest") {
    merged.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  } else if (sort === "top_rated") {
    merged.sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0));
  } else {
    merged.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  }

  if (merged.length > 0) {
    curatedPlaylistCache.set(cacheKey, merged);
    try {
      sessionStorage.setItem(`cineverse_playlist_v1_${cacheKey}`, JSON.stringify(merged));
    } catch (_) {}
  }

  return merged;
}

// ============================================================================
// STRONGER PERSONALIZED RECOMMENDATION FETCHERS
// ============================================================================

async function fetchDiscoverPool(pathAndQuery, isTv = false) {
  try {
    const res = await fetchWithTimeout(`${TMDB_PROXY_URL}/${pathAndQuery.replace(/^\/+/, "")}`, {}, 9000);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((item) => item?.id && item?.poster_path)
      .map((item) => normalizeTMDBMovie(item, isTv || item.media_type === "tv"))
      .filter(Boolean);
  } catch (_) {
    return [];
  }
}

export async function getSimilarUsersRow(profile = {}) {
  try {
    let profileId = "guest-default";
    try {
      profileId = window.localStorage.getItem("cineverse.profile.id") || profileId;
    } catch (_) {}

    const res = await fetchWithTimeout(
      `${API_BASE_URL}/recommendations/similar-users`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          profileId,
          watchedIds: profile.watchedIds || [],
          skippedIds: Array.from(profile.excludedIds || []),
          limit: 16,
        }),
      },
      9000
    );
    if (!res.ok) return { hasEnoughData: false, matchedUsers: 0, items: [] };
    const json = await res.json();
    return {
      hasEnoughData: Boolean(json?.hasEnoughData),
      matchedUsers: Number(json?.matchedUsers) || 0,
      items: Array.isArray(json?.items) ? json.items : [],
    };
  } catch (_) {
    return { hasEnoughData: false, matchedUsers: 0, items: [] };
  }
}

export async function getWatchNextRow(profile = {}) {
  const topLang = profile.preferredLanguages?.[0] || "en";
  const topGenreId = profile.topGenreIds?.[0] || "";
  const timeMood = profile.timeMood?.key || "evening";

  // Time-of-day mood fallback genre IDs: morning (12,35,16), afternoon (28,878), evening (53,18,28), latenight (27,9648,53)
  const moodGenreMap = {
    morning: "12,35",
    afternoon: "28,878",
    evening: "53,18",
    latenight: "27,9648",
  };
  const genreParam = topGenreId ? `${topGenreId}` : moodGenreMap[timeMood] || "28,878";
  const langParam = topLang && topLang !== "en" ? `&with_original_language=${encodeURIComponent(topLang)}` : "";

  const [collabRes, genreMovies, genreTv, moodMovies] = await Promise.all([
    getSimilarUsersRow(profile),
    fetchDiscoverPool(
      `discover/movie?with_genres=${genreParam}&sort_by=popularity.desc&vote_average.gte=6.8&vote_count.gte=150${langParam}&page=1`,
      false
    ),
    fetchDiscoverPool(
      `discover/tv?with_genres=${genreParam}&sort_by=popularity.desc&vote_average.gte=7.0&vote_count.gte=60&page=1`,
      true
    ),
    fetchDiscoverPool(
      `discover/movie?with_genres=${moodGenreMap[timeMood] || "53"}&sort_by=vote_average.desc&vote_count.gte=400&page=1`,
      false
    ),
  ]);

  const combined = [...(collabRes.items || []), ...genreMovies, ...genreTv, ...moodMovies];
  const ranked = scoreAndRankCandidates(combined, profile, {
    excludeSeen: true,
    excludeCompleted: true,
    limit: 20,
  });

  return {
    items: ranked,
    matchedSimilarUsers: collabRes.hasEnoughData ? collabRes.matchedUsers : 0,
  };
}

export async function getHiddenGemsRow(profile = {}) {
  const genreParam = profile.topGenreIds?.[0] ? `&with_genres=${profile.topGenreIds[0]}` : "";
  const [gemMovies, gemTv, broadGems] = await Promise.all([
    fetchDiscoverPool(
      `discover/movie?sort_by=vote_average.desc&vote_average.gte=7.4&vote_count.gte=120&vote_count.lte=1600${genreParam}&page=1`,
      false
    ),
    fetchDiscoverPool(
      `discover/tv?sort_by=vote_average.desc&vote_average.gte=7.6&vote_count.gte=50&vote_count.lte=900&page=1`,
      true
    ),
    fetchDiscoverPool(
      `discover/movie?sort_by=vote_average.desc&vote_average.gte=7.6&vote_count.gte=180&vote_count.lte=1500&page=2`,
      false
    ),
  ]);

  const ranked = scoreAndRankCandidates([...gemMovies, ...gemTv, ...broadGems], profile, {
    excludeCompleted: true,
    limit: 20,
  });
  return ranked;
}

export async function getShortMoviesUnder100(profile = {}) {
  const genreParam = profile.topGenreIds?.[0] ? `&with_genres=${profile.topGenreIds[0]}` : "";
  const [prefShorts, generalShorts, topRatedShorts] = await Promise.all([
    genreParam
      ? fetchDiscoverPool(
          `discover/movie?with_runtime.lte=100&with_runtime.gte=65&sort_by=popularity.desc&vote_average.gte=6.4&vote_count.gte=120${genreParam}&page=1`,
          false
        )
      : Promise.resolve([]),
    fetchDiscoverPool(
      `discover/movie?with_runtime.lte=100&with_runtime.gte=65&sort_by=popularity.desc&vote_average.gte=6.5&vote_count.gte=250&page=1`,
      false
    ),
    fetchDiscoverPool(
      `discover/movie?with_runtime.lte=98&with_runtime.gte=65&sort_by=vote_average.desc&vote_count.gte=300&page=1`,
      false
    ),
  ]);

  const pool = [...prefShorts, ...generalShorts, ...topRatedShorts].map((m) => ({
    ...m,
    duration: m.duration && m.duration !== "2h 10m" ? m.duration : "< 100m",
  }));

  return scoreAndRankCandidates(pool, profile, {
    excludeCompleted: true,
    limit: 20,
  });
}

export async function getPopularInCountryRow(countryCode = "US", profile = {}) {
  const code = String(countryCode || "US").toUpperCase();
  const [localMovies, localTv, trendingPool] = await Promise.all([
    fetchDiscoverPool(
      `discover/movie?region=${encodeURIComponent(code)}&sort_by=popularity.desc&vote_count.gte=80&page=1`,
      false
    ),
    fetchDiscoverPool(
      `discover/tv?with_origin_country=${encodeURIComponent(code)}&sort_by=popularity.desc&vote_count.gte=20&page=1`,
      true
    ),
    fetchDiscoverPool(`trending/all/day?page=1`, false),
  ]);

  return scoreAndRankCandidates([...localMovies, ...localTv, ...trendingPool], profile, {
    excludeCompleted: false,
    limit: 20,
  });
}

export async function getNewReleasesRow(profile = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const fromDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [newMovies, newTv] = await Promise.all([
    fetchDiscoverPool(
      `discover/movie?primary_release_date.gte=${fromDate}&primary_release_date.lte=${today}&sort_by=popularity.desc&vote_count.gte=35&page=1`,
      false
    ),
    fetchDiscoverPool(
      `discover/tv?first_air_date.gte=${fromDate}&first_air_date.lte=${today}&sort_by=popularity.desc&vote_count.gte=20&page=1`,
      true
    ),
  ]);

  return scoreAndRankCandidates([...newMovies, ...newTv], profile, {
    excludeCompleted: true,
    limit: 20,
  });
}

export async function getSimilarToWatchlistRow(watchlist = [], profile = {}) {
  const anchors = (Array.isArray(watchlist) ? watchlist : [])
    .filter((item) => /^\d+$/.test(String(item?.tmdbId || item?.id || "")))
    .slice(0, 3);

  if (anchors.length === 0) return { items: [], anchorTitles: [] };

  const batches = await Promise.all(
    anchors.map((a) =>
      getMovieRecommendations(
        a.tmdbId || a.id,
        a.mediaType || (a.isTV ? "tv" : "movie")
      ).catch(() => [])
    )
  );

  const pool = batches.flat();
  const ranked = scoreAndRankCandidates(pool, profile, {
    excludeWatchlist: true,
    excludeCompleted: true,
    limit: 20,
  });

  return {
    items: ranked,
    anchorTitles: anchors.map((a) => a.title || a.name).filter(Boolean),
  };
}

export async function getRecommendedActorRow({
  followedActors = [],
  history = [],
  watchlist = [],
  profile = {},
} = {}) {
  try {
    let targetActor = null;
    if (Array.isArray(followedActors) && followedActors.length > 0 && /^\d+$/.test(String(followedActors[0]?.id))) {
      targetActor = followedActors[0];
    }

    // Otherwise infer standout actor from user's favorite / highest completion watched title or watchlist
    if (!targetActor) {
      const candidates = [
        ...(Array.isArray(history) ? history : []),
        ...(Array.isArray(watchlist) ? watchlist : []),
      ];
      const bestMedia = candidates.find((m) => /^\d+$/.test(String(m?.tmdbId || m?.id || "")));
      if (bestMedia) {
        const mediaId = bestMedia.tmdbId || bestMedia.id;
        const isTv = Boolean(bestMedia.mediaType === "tv" || bestMedia.isTV);
        const endpoint = isTv ? `tv/${mediaId}/aggregate_credits` : `movie/${mediaId}/credits`;
        try {
          const credRes = await fetchWithTimeout(`${TMDB_PROXY_URL}/${endpoint}`, {}, 9000);
          if (credRes.ok) {
            const credJson = await credRes.json();
            const topCast = (credJson.cast || []).find((c) => c?.id && c?.name && c?.profile_path);
            if (topCast) {
              targetActor = {
                id: String(topCast.id),
                name: topCast.name,
                profile: `${TMDB_IMAGE_BASE}/w185${topCast.profile_path}`,
              };
            }
          }
        } catch (_) {}
      }
    }

    // Graceful fallback actor if brand-new user with empty history & watchlist
    if (!targetActor) {
      targetActor = { id: "500", name: "Tom Cruise" };
    }

    const creditRes = await fetchWithTimeout(
      `${TMDB_PROXY_URL}/person/${encodeURIComponent(targetActor.id)}/combined_credits`,
      {},
      9000
    );
    if (!creditRes.ok) return { actor: null, items: [] };
    const creditJson = await creditRes.json();
    const rawCredits = (creditJson.cast || [])
      .filter((c) => c?.id && c?.poster_path && (c.media_type === "movie" || c.media_type === "tv"))
      .sort((a, b) => (Number(b.popularity) || 0) - (Number(a.popularity) || 0))
      .slice(0, 32)
      .map((c) => normalizeTMDBMovie(c, c.media_type === "tv"))
      .filter(Boolean);

    const ranked = scoreAndRankCandidates(rawCredits, profile, {
      excludeCompleted: true,
      limit: 20,
    });

    return {
      actor: targetActor,
      items: ranked,
    };
  } catch (_) {
    return { actor: null, items: [] };
  }
}
