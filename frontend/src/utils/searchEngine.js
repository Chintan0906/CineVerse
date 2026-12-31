/**
 * CineVerse Smart Search Engine (zero dependencies)
 * Provides Elasticsearch-style weighted fuzzy matching, typo tolerance,
 * romanized/Bollywood/anime aliases, natural-language query parsing,
 * scoped prefixes, IMDb/TMDB ID detection, search history, recent titles,
 * saved filter presets, safe match highlighting, and Kids-profile filtering.
 */

const HISTORY_KEY = "cineverse_search_history_v1";
const RECENT_TITLES_KEY = "cineverse_recent_clicked_titles_v1";
const PRESETS_KEY = "cineverse_saved_search_presets_v1";

const MAX_HISTORY = 10;
const MAX_RECENT_TITLES = 8;
const MAX_PRESETS = 8;

function readJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

/* ==========================================================================
   1. SEARCH HISTORY, RECENTLY CLICKED TITLES & SAVED FILTER PRESETS
   ========================================================================== */

export function getSearchHistory() {
  const list = readJson(HISTORY_KEY, []);
  return Array.isArray(list) ? list.filter((q) => typeof q === "string" && q.trim()) : [];
}

export function addSearchHistory(query) {
  const clean = String(query || "").trim();
  if (clean.length < 2) return getSearchHistory();
  const prev = getSearchHistory();
  const lower = clean.toLowerCase();
  const next = [clean, ...prev.filter((item) => item.toLowerCase() !== lower)].slice(0, MAX_HISTORY);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function removeSearchHistoryItem(query) {
  const lower = String(query || "").trim().toLowerCase();
  const next = getSearchHistory().filter((item) => item.toLowerCase() !== lower);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function clearSearchHistory() {
  writeJson(HISTORY_KEY, []);
  return [];
}

export function getRecentClickedTitles() {
  const list = readJson(RECENT_TITLES_KEY, []);
  return Array.isArray(list) ? list.filter((t) => t && t.id && t.title) : [];
}

export function recordRecentClickedTitle(item) {
  if (!item || !item.id) return getRecentClickedTitles();
  const isTv = Boolean(item.mediaType === "tv" || item.isTV);
  const compact = {
    id: item.id,
    tmdbId: item.tmdbId || item.id,
    title: item.title || item.name || "Untitled",
    poster: item.poster || "",
    backdrop: item.backdrop || "",
    year: item.year || "",
    rating: item.rating || "",
    mediaType: isTv ? "tv" : "movie",
    isTV: isTv,
    genre: item.genre || (Array.isArray(item.genres) ? item.genres[0] : "") || "",
  };
  const key = `${compact.mediaType}:${compact.id}`;
  const prev = getRecentClickedTitles();
  const next = [
    compact,
    ...prev.filter((t) => `${t.mediaType || (t.isTV ? "tv" : "movie")}:${t.id}` !== key),
  ].slice(0, MAX_RECENT_TITLES);
  writeJson(RECENT_TITLES_KEY, next);
  return next;
}

export function clearRecentClickedTitles() {
  writeJson(RECENT_TITLES_KEY, []);
  return [];
}

export function getSavedFilterPresets() {
  const list = readJson(PRESETS_KEY, []);
  return Array.isArray(list) ? list.filter((p) => p && p.id && p.name && p.filters) : [];
}

export function saveFilterPreset(name, filters) {
  const cleanName = String(name || "").trim().slice(0, 40);
  if (!cleanName || !filters) return getSavedFilterPresets();
  const prev = getSavedFilterPresets();
  const entry = {
    id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    filters: { ...filters },
    createdAt: Date.now(),
  };
  const next = [entry, ...prev.filter((p) => p.name.toLowerCase() !== cleanName.toLowerCase())].slice(
    0,
    MAX_PRESETS
  );
  writeJson(PRESETS_KEY, next);
  return next;
}

export function deleteFilterPreset(id) {
  const next = getSavedFilterPresets().filter((p) => p.id !== id);
  writeJson(PRESETS_KEY, next);
  return next;
}

/* ==========================================================================
   2. ALTERNATE / ROMANIZED / ABBREVIATION / COMMON TYPO ALIASES
   ========================================================================== */

const TITLE_ALIASES = {
  // Anime (romanized -> English / canonical)
  "kimi no na wa": "Your Name",
  "shingeki no kyojin": "Attack on Titan",
  "snk": "Attack on Titan",
  "aot": "Attack on Titan",
  "kimetsu no yaiba": "Demon Slayer",
  "kny": "Demon Slayer",
  "jjk": "Jujutsu Kaisen",
  "jujutsu": "Jujutsu Kaisen",
  "bnha": "My Hero Academia",
  "mha": "My Hero Academia",
  "boku no hero": "My Hero Academia",
  "fmab": "Fullmetal Alchemist Brotherhood",
  "fma": "Fullmetal Alchemist",
  "opm": "One Punch Man",
  "hxh": "Hunter x Hunter",
  "dbz": "Dragon Ball Z",
  "dbs": "Dragon Ball Super",
  "sao": "Sword Art Online",
  "koe no katachi": "A Silent Voice",
  "tenki no ko": "Weathering with You",
  "sen to chihiro": "Spirited Away",
  "mononoke": "Princess Mononoke",
  "haikyu": "Haikyuu",
  "csm": "Chainsaw Man",
  "solo leveling": "Solo Leveling",

  // Bollywood / Indian cinema abbreviations & typos
  "ddlj": "Dilwale Dulhania Le Jayenge",
  "k3g": "Kabhi Khushi Kabhie Gham",
  "kkhh": "Kuch Kuch Hota Hai",
  "znmd": "Zindagi Na Milegi Dobara",
  "yjhd": "Yeh Jawaani Hai Deewani",
  "dch": "Dil Chahta Hai",
  "kgf": "K.G.F",
  "jwan": "Jawan",
  "pthan": "Pathaan",
  "dhrishyam": "Drishyam",
  "bahubali": "Baahubali",
  "3idiot": "3 Idiots",
  "3idiots": "3 Idiots",

  // Global franchises & frequent typos
  "lotr": "Lord of the Rings",
  "got": "Game of Thrones",
  "hotd": "House of the Dragon",
  "hp": "Harry Potter",
  "sw": "Star Wars",
  "mcu": "Avengers",
  "bb": "Breaking Bad",
  "bcs": "Better Call Saul",
  "himym": "How I Met Your Mother",
  "tbbt": "The Big Bang Theory",
  "b99": "Brooklyn Nine-Nine",
  "atla": "Avatar The Last Airbender",
  "interstelar": "Interstellar",
  "intersteller": "Interstellar",
  "oppenhimer": "Oppenheimer",
  "openheimer": "Oppenheimer",
  "avngers": "Avengers",
  "avengres": "Avengers",
  "braking bad": "Breaking Bad",
  "incepton": "Inception",
  "inceptionn": "Inception",
  "spiderman": "Spider-Man",
  "bat man": "Batman",
  "super man": "Superman",
  "deadpol": "Deadpool",
  "strangerthings": "Stranger Things",
  "peakyblinders": "Peaky Blinders",
};

export function resolveTitleAlias(query) {
  const key = String(query || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return null;
  if (TITLE_ALIASES[key]) return TITLE_ALIASES[key];
  return null;
}

/* ==========================================================================
   3. SMART QUERY PARSER (IDs, URLs, Scoped Prefixes, Natural Language)
   ========================================================================== */

const SCOPE_PREFIX_RE = /^(movie|movies|film|tv|series|show|anime|bollywood|hindi|actor|cast|person|director|collection|franchise|studio|company|theme|keyword|tmdb|imdb)\s*:\s*(.+)$/i;

const NL_GENRE_MAP = [
  { re: /\b(sci[-\s]?fi|science fiction|space|cyberpunk)\b/i, movieId: 878, tvId: 10765, label: "Sci-Fi" },
  { re: /\b(horror|scary|spooky|slasher|ghost)\b/i, movieId: 27, tvId: 9648, label: "Horror" },
  { re: /\b(thriller|suspense|intense)\b/i, movieId: 53, tvId: 9648, label: "Thriller" },
  { re: /\b(romance|romantic|love story|romcom|rom-com)\b/i, movieId: 10749, tvId: 18, label: "Romance" },
  { re: /\b(comedy|funny|hilarious|laugh)\b/i, movieId: 35, tvId: 35, label: "Comedy" },
  { re: /\b(cozy|feel[-\s]?good|wholesome|warm)\b/i, movieId: 35, tvId: 35, label: "Comedy / Feel-Good" },
  { re: /\b(mystery|whodunit|detective|mind[-\s]?bending)\b/i, movieId: 9648, tvId: 9648, label: "Mystery" },
  { re: /\b(crime|heist|mafia|gangster)\b/i, movieId: 80, tvId: 80, label: "Crime" },
  { re: /\b(action|fight|martial arts|masala)\b/i, movieId: 28, tvId: 10759, label: "Action" },
  { re: /\b(adventure|quest|epic)\b/i, movieId: 12, tvId: 10759, label: "Adventure" },
  { re: /\b(fantasy|magic|wizard|dragon)\b/i, movieId: 14, tvId: 10765, label: "Fantasy" },
  { re: /\b(drama|emotional|tearjerker)\b/i, movieId: 18, tvId: 18, label: "Drama" },
  { re: /\b(animation|animated|cartoon)\b/i, movieId: 16, tvId: 16, label: "Animation" },
  { re: /\b(documentary|docu|true story)\b/i, movieId: 99, tvId: 99, label: "Documentary" },
  { re: /\b(family|kids)\b/i, movieId: 10751, tvId: 10751, label: "Family" },
];

const NL_LANG_MAP = [
  { re: /\b(bollywood|hindi)\b/i, code: "hi", label: "Hindi" },
  { re: /\b(korean|k[-\s]?drama|kdrama)\b/i, code: "ko", label: "Korean" },
  { re: /\b(japanese|anime)\b/i, code: "ja", label: "Japanese" },
  { re: /\b(tamil|kollywood)\b/i, code: "ta", label: "Tamil" },
  { re: /\b(telugu|tollywood)\b/i, code: "te", label: "Telugu" },
  { re: /\b(malayalam)\b/i, code: "ml", label: "Malayalam" },
  { re: /\b(kannada)\b/i, code: "kn", label: "Kannada" },
  { re: /\b(spanish)\b/i, code: "es", label: "Spanish" },
  { re: /\b(french)\b/i, code: "fr", label: "French" },
  { re: /\b(english|hollywood)\b/i, code: "en", label: "English" },
];

const NL_WORDS_RE =
  /\b(movies?|films?|series|shows?|tv|anime|bollywood|hindi|korean|k-?drama|kdrama|japanese|tamil|telugu|malayalam|kannada|spanish|french|english|hollywood|sci-?fi|science fiction|horror|scary|spooky|thriller|suspense|romance|romantic|rom-?com|comedy|funny|cozy|feel-?good|wholesome|mystery|detective|mind-?bending|crime|heist|action|adventure|fantasy|drama|emotional|animation|animated|documentary|family|kids|under|below|over|after|before|since|from|in|of|with|rated|rating|best|top|good|great|new|newest|latest|recent|short|long|minutes?|mins?|hours?|hrs?|90s|80s|2000s|2010s|2020s|70s|19\d0s|20\d0s|\d\.\d\+|\d\+|19\d{2}|20\d{2})\b/gi;

export function parseSmartQuery(raw) {
  const input = String(raw || "").trim();
  const empty = {
    raw: input,
    cleanQuery: "",
    resolvedAlias: null,
    scope: null,
    directId: null, // { kind: "imdb" | "tmdb", id, mediaType? }
    nlFilters: null,
    hasNlFilters: false,
    chips: [],
  };
  if (!input) return empty;

  // 1. Direct IMDb ID (e.g. tt0816692)
  const imdbMatch = input.match(/\b(tt\d{6,10})\b/i);
  if (imdbMatch && input.replace(imdbMatch[0], "").trim().length <= 8) {
    return {
      ...empty,
      directId: { kind: "imdb", id: imdbMatch[1].toLowerCase() },
      chips: [`IMDb ${imdbMatch[1].toLowerCase()}`],
    };
  }

  // 2. Direct TMDB URL (e.g. https://www.themoviedb.org/movie/27205-inception)
  const tmdbUrlMatch = input.match(/themoviedb\.org\/(movie|tv)\/(\d+)/i);
  if (tmdbUrlMatch) {
    return {
      ...empty,
      directId: {
        kind: "tmdb",
        mediaType: tmdbUrlMatch[1].toLowerCase(),
        id: tmdbUrlMatch[2],
      },
      chips: [`TMDB ${tmdbUrlMatch[1].toUpperCase()} #${tmdbUrlMatch[2]}`],
    };
  }

  // 3. Scoped prefixes (e.g. anime:naruto, bollywood:jawan, actor:nolan, tmdb:27205)
  const prefixMatch = input.match(SCOPE_PREFIX_RE);
  if (prefixMatch) {
    const rawPrefix = prefixMatch[1].toLowerCase();
    const rest = prefixMatch[2].trim();

    if (rawPrefix === "imdb" && /^tt\d{5,10}$/i.test(rest)) {
      return {
        ...empty,
        directId: { kind: "imdb", id: rest.toLowerCase() },
        chips: [`IMDb ${rest.toLowerCase()}`],
      };
    }
    if (rawPrefix === "tmdb" && /^\d+$/.test(rest)) {
      return {
        ...empty,
        directId: { kind: "tmdb", mediaType: "movie", id: rest },
        chips: [`TMDB #${rest}`],
      };
    }

    let scope = rawPrefix;
    if (["movies", "film"].includes(rawPrefix)) scope = "movie";
    if (["series", "show"].includes(rawPrefix)) scope = "tv";
    if (rawPrefix === "hindi") scope = "bollywood";
    if (["cast", "person", "director"].includes(rawPrefix)) scope = "actor";
    if (rawPrefix === "franchise") scope = "collection";
    if (rawPrefix === "company") scope = "studio";
    if (rawPrefix === "keyword") scope = "theme";

    const alias = resolveTitleAlias(rest);
    return {
      ...empty,
      scope,
      cleanQuery: rest,
      resolvedAlias: alias,
      chips: [`Scope: ${scope.charAt(0).toUpperCase() + scope.slice(1)}`],
    };
  }

  // 4. Title alias resolution (romanized anime / Bollywood abbreviations / typos)
  const directAlias = resolveTitleAlias(input);

  // 5. Natural-language / inline filter detection (only activate as NL filters when
  //    at least one structural filter cue is found alongside descriptive words,
  //    so normal titles like "Dark" or "Action Hero" stay normal title searches!)
  const nl = {};
  const chips = [];
  let cueCount = 0;

  // Type
  if (/\banime\b/i.test(input)) {
    nl.type = "tv";
    nl.lang = "ja";
    chips.push("Anime");
    cueCount += 2;
  } else if (/\b(series|tv shows?|shows?|k-?drama|kdrama)\b/i.test(input)) {
    nl.type = "tv";
    chips.push("Series");
    cueCount += 1;
  } else if (/\b(movies?|films?)\b/i.test(input)) {
    nl.type = "movie";
    chips.push("Movies");
    cueCount += 1;
  }

  // Language
  if (!nl.lang) {
    for (const l of NL_LANG_MAP) {
      if (l.re.test(input)) {
        nl.lang = l.code;
        chips.push(l.label);
        cueCount += 1;
        break;
      }
    }
  }

  // Genres
  const matchedGenres = [];
  for (const g of NL_GENRE_MAP) {
    if (g.re.test(input)) {
      const id = nl.type === "tv" ? g.tvId : g.movieId;
      if (!matchedGenres.includes(id)) {
        matchedGenres.push(id);
        chips.push(g.label);
        cueCount += 1;
      }
    }
  }
  if (matchedGenres.length > 0) nl.genres = matchedGenres.slice(0, 2);

  // Runtime: "under 2h", "under 100m", "short"
  const underHrMatch = input.match(/\b(?:under|below|<)\s*(\d(?:\.\d)?)\s*(?:h|hr|hrs|hours?)\b/i);
  const underMinMatch = input.match(/\b(?:under|below|<)\s*(\d{2,3})\s*(?:m|min|mins|minutes?)\b/i);
  if (underHrMatch) {
    const mins = Math.round(parseFloat(underHrMatch[1]) * 60);
    nl.runtime = mins <= 90 ? 90 : mins <= 120 ? 120 : 150;
    chips.push(`≤ ${nl.runtime}m`);
    cueCount += 2;
  } else if (underMinMatch) {
    const mins = Number(underMinMatch[1]);
    nl.runtime = mins <= 90 ? 90 : mins <= 120 ? 120 : 150;
    chips.push(`≤ ${nl.runtime}m`);
    cueCount += 2;
  } else if (/\bshort\b/i.test(input) && /\b(movies?|films?)\b/i.test(input)) {
    nl.runtime = 90;
    chips.push("≤ 90m");
    cueCount += 1;
  }

  // Rating: "8+", "7.5+", "rated 8"
  const ratingMatch = input.match(/\b([6-9](?:\.\d)?)\s*\+|\brated\s+([6-9](?:\.\d)?)\b/i);
  if (ratingMatch) {
    const val = parseFloat(ratingMatch[1] || ratingMatch[2]);
    const bucket = val >= 8 ? 8 : val >= 7 ? 7 : 6;
    nl.minRating = bucket;
    chips.push(`★ ${bucket}+`);
    cueCount += 2;
  }

  // Year / Decade: "90s", "2000s", "after 2020", "before 2010", "2022"
  const decadeMatch = input.match(/\b(19)?([789]0)s\b|\b(20[012]0)s\b/i);
  const afterMatch = input.match(/\b(?:after|since|from)\s+(19\d{2}|20\d{2})\b/i);
  const beforeMatch = input.match(/\b(?:before)\s+(19\d{2}|20\d{2})\b/i);
  const exactYearMatch = input.match(/\b(19\d{2}|20\d{2})\b/);
  if (decadeMatch) {
    const start = decadeMatch[3] ? Number(decadeMatch[3]) : 1900 + Number(decadeMatch[2]);
    nl.yearFrom = String(start);
    nl.yearTo = String(start + 9);
    chips.push(`${start}s`);
    cueCount += 2;
  } else if (afterMatch) {
    nl.yearFrom = afterMatch[1];
    chips.push(`${afterMatch[1]}+`);
    cueCount += 2;
  } else if (beforeMatch) {
    nl.yearTo = beforeMatch[1];
    chips.push(`≤ ${beforeMatch[1]}`);
    cueCount += 2;
  } else if (exactYearMatch && input.trim().length > 4) {
    // Allow inline year qualifier like "batman 2022"
    nl.yearFrom = exactYearMatch[1];
    nl.yearTo = exactYearMatch[1];
    chips.push(exactYearMatch[1]);
  }

  // Sort hints
  if (/\b(best|top|highest rated)\b/i.test(input)) {
    nl.sort = "top";
    chips.push("Top rated");
  } else if (/\b(new|newest|latest|recent)\b/i.test(input)) {
    nl.sort = "new";
    chips.push("Newest");
  }

  // Only treat as natural-language discover query when there are strong cues AND few leftover words
  const leftover = input.replace(NL_WORDS_RE, " ").replace(/\s+/g, " ").trim();
  const isPureNl = cueCount >= 2 && leftover.length <= 2;

  return {
    raw: input,
    cleanQuery: isPureNl ? "" : exactYearMatch && !isPureNl ? input.replace(exactYearMatch[0], "").replace(/\s+/g, " ").trim() || input : input,
    resolvedAlias: directAlias,
    scope: nl.lang === "ja" && /\banime\b/i.test(input) ? "anime" : nl.lang === "hi" && /\bbollywood\b/i.test(input) ? "bollywood" : null,
    directId: null,
    nlFilters: Object.keys(nl).length > 0 ? nl : null,
    hasNlFilters: isPureNl && Object.keys(nl).length > 0,
    chips,
  };
}

/* ==========================================================================
   4. WEIGHTED FUZZY RELEVANCE & TYPO TOLERANCE (Levenshtein + Tokens)
   ========================================================================== */

export function levenshtein(a, b) {
  const s = String(a || "");
  const t = String(b || "");
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  if (Math.abs(s.length - t.length) > 4) return 99;

  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const temp = prev[j];
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
      diag = temp;
    }
  }
  return prev[t.length];
}

export function scoreTitleRelevance(item, query) {
  if (!item || !query) return 0;
  const q = String(query || "").trim().toLowerCase();
  const title = String(item.title || item.name || "").trim().toLowerCase();
  if (!title) return 0;

  let score = 0;

  if (title === q) score += 1000;
  else if (title.startsWith(q)) score += 520;
  else if (title.includes(` ${q}`)) score += 360;
  else if (title.includes(q)) score += 220;

  // Token overlap + typo tolerance
  const qTokens = q.split(/\s+/).filter((t) => t.length >= 2);
  const tTokens = title.split(/[\s:,\-–—]+/).filter(Boolean);
  for (const qt of qTokens) {
    if (tTokens.some((tt) => tt === qt)) {
      score += 110;
    } else if (tTokens.some((tt) => tt.startsWith(qt))) {
      score += 65;
    } else if (qt.length >= 4) {
      const bestDist = tTokens.reduce((min, tt) => Math.min(min, levenshtein(qt, tt)), 99);
      if (bestDist === 1) score += 75;
      else if (bestDist === 2 && qt.length >= 5) score += 40;
    }
  }

  // Whole-string fuzzy distance for short queries
  if (score === 0 && q.length >= 4) {
    const dist = levenshtein(q, title.slice(0, q.length + 2));
    if (dist <= 2) score += 180 - dist * 60;
  }

  // Overview / genre mild boost
  const desc = String(item.overview || item.description || "").toLowerCase();
  if (desc && q.length >= 3 && desc.includes(q)) score += 30;
  const genres = Array.isArray(item.genres) ? item.genres : [item.genre || ""];
  if (genres.some((g) => String(typeof g === "string" ? g : g?.name || "").toLowerCase().includes(q))) {
    score += 40;
  }

  // Popularity & rating gentle tie-breakers (keeps classics above obscure duplicates)
  const pop = Number(item.popularity) || 0;
  const rating = parseFloat(item.rating) || 0;
  score += Math.min(90, Math.log10(pop + 1) * 28);
  score += Math.min(24, rating * 2.2);

  // Small penalty for items with missing poster so clean results rank first
  if (!item.poster || String(item.poster).includes("unsplash")) score -= 45;

  return score;
}

export function fuzzyRankTitles(items = [], query = "") {
  if (!Array.isArray(items) || items.length <= 1 || !query) return items;
  return [...items]
    .map((item) => ({ item, _score: scoreTitleRelevance(item, query) }))
    .sort((a, b) => b._score - a._score)
    .map((entry) => entry.item);
}

export function getDidYouMeanSuggestions(query, pool = [], limit = 4) {
  const q = String(query || "").trim().toLowerCase();
  if (q.length < 3 || !Array.isArray(pool) || pool.length === 0) return [];
  const seen = new Set();
  const candidates = [];

  for (const item of pool) {
    const title = String(item?.title || item?.name || "").trim();
    const tLower = title.toLowerCase();
    if (!title || seen.has(tLower) || tLower === q) continue;
    seen.add(tLower);

    const words = tLower.split(/[\s:,\-–—]+/).filter(Boolean);
    const fullDist = levenshtein(q, tLower);
    const wordDist = words.reduce((min, w) => Math.min(min, levenshtein(q, w)), 99);
    const best = Math.min(fullDist, wordDist);
    const maxAllowed = q.length >= 6 ? 3 : 2;
    const isSub = tLower.includes(q.slice(0, Math.max(3, q.length - 1)));

    if (best <= maxAllowed || isSub) {
      candidates.push({ title, item, dist: isSub ? Math.min(best, 1.5) : best, pop: Number(item?.popularity) || 0 });
    }
  }

  return candidates
    .sort((a, b) => a.dist - b.dist || b.pop - a.pop)
    .slice(0, limit)
    .map((c) => c.title);
}

/* ==========================================================================
   5. SAFE HIGHLIGHT SEGMENTS (no dangerouslySetInnerHTML)
   ========================================================================== */

export function getHighlightSegments(text, query) {
  const str = String(text || "");
  const q = String(query || "").trim();
  if (!str || !q || q.length < 2) return [{ text: str, match: false }];

  const lowerStr = str.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerStr.indexOf(lowerQ);
  if (idx === -1) return [{ text: str, match: false }];

  const parts = [];
  if (idx > 0) parts.push({ text: str.slice(0, idx), match: false });
  parts.push({ text: str.slice(idx, idx + q.length), match: true });
  if (idx + q.length < str.length) {
    parts.push({ text: str.slice(idx + q.length), match: false });
  }
  return parts;
}

/* ==========================================================================
   6. KIDS PROFILE SAFE FILTER
   ========================================================================== */

const KIDS_BLOCKED_GENRES = new Set(["Horror", "Crime", "War", "War & Politics"]);
const KIDS_BLOCKED_GENRE_IDS = new Set([27, 80, 10752, 10768]);

export function filterForKidsProfile(items = [], isKidsProfile = false) {
  if (!isKidsProfile || !Array.isArray(items)) return items;
  return items.filter((item) => {
    if (!item) return false;
    if (item.adult === true) return false;
    const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids.map(Number) : [];
    if (genreIds.some((id) => KIDS_BLOCKED_GENRE_IDS.has(id))) return false;
    const genres = Array.isArray(item.genres)
      ? item.genres.map((g) => String(typeof g === "string" ? g : g?.name || ""))
      : [String(item.genre || "")];
    if (genres.some((g) => KIDS_BLOCKED_GENRES.has(g))) return false;
    return true;
  });
}

/* ==========================================================================
   7. VOICE SEARCH SUPPORT CHECK
   ========================================================================== */

export function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}
