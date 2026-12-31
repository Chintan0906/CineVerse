import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  X,
  RefreshCw,
  Sparkles,
  Film,
  Tv,
  Clapperboard,
  Compass,
  SlidersHorizontal,
  Flame,
  User,
  Mic,
  MicOff,
  History,
  Trash2,
  Layers,
  Bookmark,
  Tag,
  Building2,
  TrendingUp,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieCard from "../components/movie/MovieCard";
import {
  searchMovies,
  searchActors,
  searchCollections,
  searchKeywords,
  searchCompanies,
  findByExternalId,
  discoverByKeywordId,
  discoverByCompanyId,
  getRecommendedDiscoveries,
  getMovies,
  prefetchActorById,
  matchesGenreLabel,
} from "../services/movieService";
import { useLibrary } from "../hooks/useLibrary";
import { usePreferences, LANGUAGE_OPTIONS, applyDiscoverSafety } from "../hooks/usePreferences";
import { tmdbList } from "../services/tmdbClient";
import { todayIso } from "../utils/reminders";
import {
  getSearchHistory,
  addSearchHistory,
  removeSearchHistoryItem,
  clearSearchHistory,
  getRecentClickedTitles,
  recordRecentClickedTitle,
  clearRecentClickedTitles,
  getSavedFilterPresets,
  saveFilterPreset,
  deleteFilterPreset,
  parseSmartQuery,
  getDidYouMeanSuggestions,
  filterForKidsProfile,
  getSpeechRecognitionCtor,
} from "../utils/searchEngine";
import "./SearchPage.css";
import "../styles/feature-search.css";

const TRENDING_SEARCH_CHIPS = [
  "Interstellar",
  "Breaking Bad",
  "Your Name",
  "3 Idiots",
  "hindi thriller 2020+",
  "90s cozy comedy",
  "anime:naruto",
  "tt0816692",
];

/* ---------- Advanced filters (browse via TMDB discover, or refine text-search results) ---------- */
const MOVIE_GENRE_OPTIONS = [
  { id: 28, label: "Action" },
  { id: 12, label: "Adventure" },
  { id: 16, label: "Animation", match: ["animation", "anime"] },
  { id: 35, label: "Comedy" },
  { id: 80, label: "Crime" },
  { id: 99, label: "Documentary" },
  { id: 18, label: "Drama" },
  { id: 10751, label: "Family" },
  { id: 14, label: "Fantasy" },
  { id: 36, label: "History" },
  { id: 27, label: "Horror" },
  { id: 10402, label: "Music" },
  { id: 9648, label: "Mystery" },
  { id: 10749, label: "Romance" },
  { id: 878, label: "Sci-Fi", match: ["sci-fi", "science fiction"] },
  { id: 53, label: "Thriller" },
  { id: 10752, label: "War" },
  { id: 37, label: "Western" },
];

const TV_GENRE_OPTIONS = [
  { id: 10759, label: "Action & Adventure", match: ["action", "adventure"] },
  { id: 16, label: "Animation", match: ["animation", "anime"] },
  { id: 35, label: "Comedy" },
  { id: 80, label: "Crime" },
  { id: 99, label: "Documentary" },
  { id: 18, label: "Drama" },
  { id: 10751, label: "Family" },
  { id: 10762, label: "Kids" },
  { id: 9648, label: "Mystery" },
  { id: 10765, label: "Sci-Fi & Fantasy", match: ["sci-fi", "science fiction", "fantasy"] },
  { id: 10768, label: "War & Politics", match: ["war", "politics"] },
  { id: 37, label: "Western" },
];

const RUNTIME_OPTIONS = [90, 120, 150];
const RATING_OPTIONS = [6, 7, 8];
const SORT_OPTIONS = [
  { id: "popular", label: "Popular" },
  { id: "top", label: "Top rated" },
  { id: "new", label: "Newest" },
];
const MIN_VOTES = 50;
const FILTER_DEBOUNCE_MS = 350;
const FILTER_PARAM_KEYS = ["ft", "yf", "yt", "rt", "lang", "minr", "g", "sort", "mine"];
const DEFAULT_FILTERS = {
  type: "",
  yearFrom: "",
  yearTo: "",
  runtime: 0,
  lang: "",
  minRating: 0,
  genres: [],
  sort: "popular",
  mine: false,
};

function genreOptionsFor(type) {
  return type === "tv" ? TV_GENRE_OPTIONS : MOVIE_GENRE_OPTIONS;
}

function validYear(value) {
  const n = Number(value);
  return /^\d{4}$/.test(String(value || "")) && n >= 1874 && n <= 2100 ? n : 0;
}

function readFiltersFromParams(params) {
  const type = params.get("ft");
  const runtime = Number(params.get("rt"));
  const minRating = Number(params.get("minr"));
  const lang = params.get("lang") || "";
  const sort = params.get("sort");
  const filters = {
    type: type === "movie" || type === "tv" ? type : "",
    yearFrom: validYear(params.get("yf")) ? params.get("yf") : "",
    yearTo: validYear(params.get("yt")) ? params.get("yt") : "",
    runtime: RUNTIME_OPTIONS.includes(runtime) ? runtime : 0,
    lang: LANGUAGE_OPTIONS.some((l) => l.code === lang) ? lang : "",
    minRating: RATING_OPTIONS.includes(minRating) ? minRating : 0,
    genres: [],
    sort: SORT_OPTIONS.some((s) => s.id === sort) ? sort : "popular",
    mine: params.get("mine") === "1",
  };
  const allowed = genreOptionsFor(filters.type);
  filters.genres = String(params.get("g") || "")
    .split(",")
    .map(Number)
    .filter((id) => allowed.some((g) => g.id === id));
  return filters;
}

function writeFiltersToParams(params, filters) {
  FILTER_PARAM_KEYS.forEach((key) => params.delete(key));
  if (filters.type) params.set("ft", filters.type);
  if (filters.yearFrom) params.set("yf", filters.yearFrom);
  if (filters.yearTo) params.set("yt", filters.yearTo);
  if (filters.runtime) params.set("rt", String(filters.runtime));
  if (filters.lang) params.set("lang", filters.lang);
  if (filters.minRating) params.set("minr", String(filters.minRating));
  if (filters.genres.length) params.set("g", filters.genres.join(","));
  if (filters.sort !== "popular") params.set("sort", filters.sort);
  if (filters.mine) params.set("mine", "1");
  return params;
}

function countActiveFilters(filters, hasServices) {
  let count = 0;
  if (filters.type) count += 1;
  if (validYear(filters.yearFrom) || validYear(filters.yearTo)) count += 1;
  if (filters.runtime && filters.type !== "tv") count += 1;
  if (filters.lang) count += 1;
  if (filters.minRating) count += 1;
  count += filters.genres.length;
  if (filters.sort !== "popular") count += 1;
  if (filters.mine && hasServices) count += 1;
  return count;
}

function buildDiscoverRequest(filters, preferences, profileKey = "") {
  const mediaType = filters.type === "tv" ? "tv" : "movie";
  const isTv = mediaType === "tv";
  const dateKey = isTv ? "first_air_date" : "primary_release_date";
  const sortBy =
    filters.sort === "top" ? "vote_average.desc" : filters.sort === "new" ? `${dateKey}.desc` : "popularity.desc";
  const params = { sort_by: sortBy, "vote_count.gte": MIN_VOTES };

  let from = validYear(filters.yearFrom);
  let to = validYear(filters.yearTo);
  if (from && to && from > to) [from, to] = [to, from];
  if (from) params[`${dateKey}.gte`] = `${from}-01-01`;
  if (to) params[`${dateKey}.lte`] = `${to}-12-31`;
  // "Newest" without an end year would otherwise surface unreleased placeholders
  if (!to && filters.sort === "new") params[`${dateKey}.lte`] = todayIso();

  if (!isTv && filters.runtime) params["with_runtime.lte"] = filters.runtime;
  if (filters.lang) params.with_original_language = filters.lang;
  if (filters.minRating) params["vote_average.gte"] = filters.minRating;
  const allowed = genreOptionsFor(mediaType);
  const genres = filters.genres.filter((id) => allowed.some((g) => g.id === id));
  if (genres.length) params.with_genres = genres.join(",");

  const services = Array.isArray(preferences?.services) ? preferences.services : [];
  if (filters.mine && services.length > 0) {
    params.with_watch_providers = services.join("|");
    params.watch_region = preferences.region || "IN";
    params.with_watch_monetization_types = "flatrate";
  }

  const safeParams = applyDiscoverSafety(params, mediaType);
  return {
    path: `discover/${mediaType}`,
    params: safeParams,
    mediaType,
    key: `${profileKey}:${mediaType}:${JSON.stringify(safeParams)}`,
  };
}

function itemYear(item) {
  const raw = item?.releaseDate || item?.release_date || item?.first_air_date || item?.year || "";
  return Number(String(raw).slice(0, 4)) || 0;
}

function matchesGenreOption(item, option) {
  const names = (Array.isArray(item?.genres) ? item.genres : [item?.genre])
    .filter(Boolean)
    .map((g) => String(typeof g === "string" ? g : g?.name || "").toLowerCase());
  const aliases = option.match || [option.label.toLowerCase()];
  return names.some((name) => name === option.label.toLowerCase() || aliases.some((a) => name.includes(a)));
}

/** Refine text-search results by whatever the result objects can tell us. */
function matchesClientFilters(item, filters) {
  const isTv = Boolean(item.mediaType === "tv" || item.isTV);
  if (filters.type === "movie" && isTv) return false;
  if (filters.type === "tv" && !isTv) return false;
  const year = itemYear(item);
  let from = validYear(filters.yearFrom);
  let to = validYear(filters.yearTo);
  if (from && to && from > to) [from, to] = [to, from];
  if (year && from && year < from) return false;
  if (year && to && year > to) return false;
  if (filters.minRating) {
    const rating = Number(item.rating);
    if (!Number.isFinite(rating) || rating < filters.minRating) return false;
  }
  const lang = item.originalLanguage || item.original_language;
  if (filters.lang && lang && lang !== filters.lang) return false;
  if (filters.genres.length) {
    const options = genreOptionsFor(isTv ? "tv" : "movie");
    const fallback = genreOptionsFor(filters.type);
    for (const id of filters.genres) {
      const option = options.find((g) => g.id === id) || fallback.find((g) => g.id === id);
      if (option && !matchesGenreOption(item, option)) return false;
    }
  }
  return true;
}

const GENRE_PILLS = [
  "All",
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Family",
  "Fantasy",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
];

const TYPE_FILTERS = [
  { id: "all", label: "All Titles", icon: Clapperboard },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Compass },
];

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [query, setQuery] = useState(initialQuery);
  const [activeType, setActiveType] = useState("all");
  const [activeGenre, setActiveGenre] = useState("All");

  const [searchResults, setSearchResults] = useState([]);
  const [actorResults, setActorResults] = useState([]);
  const [collectionResults, setCollectionResults] = useState([]);
  const [keywordResults, setKeywordResults] = useState([]);
  const [companyResults, setCompanyResults] = useState([]);
  const [activeEntity, setActiveEntity] = useState(null); // { kind: "keyword" | "company", id, name }
  const [searchRefreshTick, setSearchRefreshTick] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searchTotalPages, setSearchTotalPages] = useState(1);
  const [loadingMoreSearch, setLoadingMoreSearch] = useState(false);
  const [didYouMean, setDidYouMean] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [recommendations, setRecommendations] = useState([]);
  const [isRefreshingRecs, setIsRefreshingRecs] = useState(false);

  const [localCatalogue, setLocalCatalogue] = useState([]);
  const [searchHistory, setSearchHistory] = useState(() => getSearchHistory());
  const [recentTitles, setRecentTitles] = useState(() => getRecentClickedTitles());
  const [presets, setPresets] = useState(() => getSavedFilterPresets());
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [isListening, setIsListening] = useState(false);

  const searchInputRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const searchAbortRef = useRef(null);
  const recognitionRef = useRef(null);

  const { watchlist, toggleWatchlist } = useLibrary();
  const { preferences, activeProfile } = usePreferences();
  const isKidsProfile = Boolean(activeProfile?.kids);
  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const parsedQuery = useMemo(() => parseSmartQuery(query), [query]);

  // Stable wrapper so URL updates don't re-trigger effects (setSearchParams changes identity per URL)
  const setSearchParamsRef = useRef(setSearchParams);
  useEffect(() => {
    setSearchParamsRef.current = setSearchParams;
  }, [setSearchParams]);
  const updateParams = useCallback((mutate) => {
    setSearchParamsRef.current(
      (prev) => {
        const next = new URLSearchParams(prev);
        mutate(next);
        return next;
      },
      { replace: true }
    );
  }, []);

  const [filters, setFilters] = useState(() => readFiltersFromParams(searchParams));
  const [filtersOpen, setFiltersOpen] = useState(() => searchParams.get("filters") === "1");
  const hasServices = Array.isArray(preferences.services) && preferences.services.length > 0;
  const activeFilterCount = countActiveFilters(filters, hasServices);
  const hasTextQuery = query.trim().length > 0;
  const discoverActive = !hasTextQuery && activeFilterCount > 0;

  const applyFilters = useCallback(
    (patch) => {
      setFilters((prev) => {
        const next = { ...prev, ...patch };
        if (patch.type !== undefined && patch.type !== prev.type) {
          const allowed = genreOptionsFor(next.type);
          next.genres = next.genres.filter((id) => allowed.some((g) => g.id === id));
        }
        return next;
      });
    },
    []
  );

  // Mirror filters into the URL so results are shareable
  useEffect(() => {
    updateParams((params) => writeFiltersToParams(params, filters));
  }, [filters, updateParams]);

  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  const toggleFiltersPanel = () => {
    const next = !filtersOpen;
    setFiltersOpen(next);
    updateParams((params) => {
      if (next) params.set("filters", "1");
      else params.delete("filters");
    });
  };

  const toggleGenreFilter = (id) => {
    applyFilters({
      genres: filters.genres.includes(id) ? filters.genres.filter((g) => g !== id) : [...filters.genres, id],
    });
  };

  const profileKey = `${activeProfile?.id || ""}:${activeProfile?.kids ? "kids" : ""}`;
  const discoverRequest = useMemo(
    () => (discoverActive ? buildDiscoverRequest(filters, preferences, profileKey) : null),
    // activeProfile changes the kids-safety params applied inside buildDiscoverRequest
    [discoverActive, filters, preferences, profileKey]
  );

  const [discoverState, setDiscoverState] = useState({
    key: "",
    items: [],
    page: 0,
    totalPages: 0,
    totalResults: 0,
    error: "",
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const discoverLoading = Boolean(discoverRequest) && discoverState.key !== discoverRequest.key;

  // Debounced discover fetch whenever the filter set changes
  useEffect(() => {
    if (!discoverRequest) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await tmdbList(
          discoverRequest.path,
          { ...discoverRequest.params, page: 1 },
          { isTv: discoverRequest.mediaType === "tv", signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setDiscoverState({
          key: discoverRequest.key,
          items: res.items,
          page: res.page,
          totalPages: Math.min(res.totalPages, 500),
          totalResults: res.totalResults,
          error: "",
        });
      } catch {
        if (controller.signal.aborted) return;
        setDiscoverState({
          key: discoverRequest.key,
          items: [],
          page: 0,
          totalPages: 0,
          totalResults: 0,
          error: "Couldn't load filtered titles right now. Try again in a moment.",
        });
      }
    }, FILTER_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [discoverRequest]);

  const loadMoreDiscover = async () => {
    if (!discoverRequest || loadingMore || discoverState.page >= discoverState.totalPages) return;
    const request = discoverRequest;
    setLoadingMore(true);
    try {
      const res = await tmdbList(
        request.path,
        { ...request.params, page: discoverState.page + 1 },
        { isTv: request.mediaType === "tv" }
      );
      setDiscoverState((prev) => {
        if (prev.key !== request.key) return prev;
        const seen = new Set(prev.items.map((m) => String(m.id)));
        return {
          ...prev,
          items: [...prev.items, ...res.items.filter((m) => !seen.has(String(m.id)))],
          page: res.page,
          totalPages: Math.min(res.totalPages, 500),
        };
      });
    } catch {
      setDiscoverState((prev) => (prev.key === request.key ? { ...prev, error: "Couldn't load more titles." } : prev));
    } finally {
      setLoadingMore(false);
    }
  };

  // Load local catalogue cache for instant 0ms searches
  useEffect(() => {
    getMovies().then((data) => {
      if (data && Array.isArray(data.movies)) {
        setLocalCatalogue(data.movies);
      }
    });
  }, []);

  // Fetch or refresh recommendations scoped to selected category + genre
  const loadRecommendations = useCallback(async (forcedGenre, forcedType) => {
    setIsRefreshingRecs(true);
    const targetGenre = forcedGenre !== undefined ? forcedGenre : activeGenre;
    const targetType = forcedType !== undefined ? forcedType : activeType;
    try {
      const recs = await getRecommendedDiscoveries({
        seed: Date.now() + Math.random(),
        count: 28,
        genre: targetGenre,
        type: targetType,
      });
      setRecommendations(recs);
    } catch (_) {
      // Fallback
    } finally {
      setIsRefreshingRecs(false);
    }
  }, [activeGenre, activeType]);

  // Initial recommendation load on page mount
  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  // Focus search input on "/" keypress and clear on "Escape"
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "/" && document.activeElement !== searchInputRef.current && !["INPUT", "TEXTAREA"].includes(e.target.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInputRef.current) {
        setQuery("");
        setSearchResults([]);
        updateParams((params) => params.delete("q"));
        searchInputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [updateParams]);

  // Execute Search (instant local match + debounced smart TMDB/OMDB search + AbortController)
  useEffect(() => {
    if (searchAbortRef.current) searchAbortRef.current.abort();

    const clean = query.trim();
    if (!clean) {
      setSearchResults([]);
      setActorResults([]);
      setCollectionResults([]);
      setKeywordResults([]);
      setCompanyResults([]);
      setActiveEntity(null);
      setSearchPage(1);
      setSearchTotalPages(1);
      setDidYouMean([]);
      setIsSearching(false);
      setSearchError("");
      updateParams((params) => params.delete("q"));
      return undefined;
    }

    setActiveEntity(null);
    updateParams((params) => params.set("q", clean));

    const parsed = parseSmartQuery(clean);
    const effective = parsed.resolvedAlias || parsed.cleanQuery || clean;

    // 1. Instant local matching (skip for pure natural-language or ID queries)
    const qLower = effective.toLowerCase();
    const immediateMatches = !parsed.directId && !parsed.hasNlFilters
      ? localCatalogue.filter((m) => {
          const titleMatch = (m.title || "").toLowerCase().includes(qLower);
          const genreMatch = (m.genres || [m.genre || ""]).some((g) =>
            String(typeof g === "string" ? g : g?.name || "").toLowerCase().includes(qLower)
          );
          return titleMatch || genreMatch;
        })
      : [];

    if (immediateMatches.length > 0) {
      setSearchResults(immediateMatches);
    }

    // 2. Debounced smart multi-database search with AbortController
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setIsSearching(true);
    setDidYouMean([]);
    setSearchPage(1);
    setSearchTotalPages(1);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        // Direct IMDb ID
        if (parsed.directId?.kind === "imdb") {
          const found = await findByExternalId(parsed.directId.id, { signal: controller.signal });
          if (controller.signal.aborted) return;
          setSearchResults(found);
          setActorResults([]);
          setCollectionResults([]);
          setKeywordResults([]);
          setCompanyResults([]);
          setSearchError(found.length === 0 ? `No title found for IMDb ID "${parsed.directId.id}".` : "");
          setSearchHistory(addSearchHistory(clean));
          return;
        }

        // Direct TMDB ID / URL
        if (parsed.directId?.kind === "tmdb") {
          setSearchResults([]);
          setActorResults([]);
          setCollectionResults([]);
          setKeywordResults([]);
          setCompanyResults([]);
          setSearchError("");
          return;
        }

        // Natural-language query like "90s cozy mystery under 2h": run TMDB discover directly!
        if (parsed.hasNlFilters && parsed.nlFilters) {
          const merged = { ...DEFAULT_FILTERS, ...parsed.nlFilters };
          const req = buildDiscoverRequest(merged, preferences, activeProfile?.id || "");
          const data = await tmdbList(req.path, req.params, {
            isTv: req.isTv,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          setSearchResults(data.items || []);
          setSearchPage(data.page || 1);
          setSearchTotalPages(Math.min(data.totalPages || 1, 20));
          setActorResults([]);
          setCollectionResults([]);
          setKeywordResults([]);
          setCompanyResults([]);
          setSearchError(data.items?.length ? "" : `No titles match "${clean}". Try broadening your prompt.`);
          setSearchHistory(addSearchHistory(clean));
          return;
        }

        const [moviePayload, people, collections, keywords, companies] = await Promise.all([
          parsed.scope === "actor" || parsed.scope === "collection" || parsed.scope === "theme" || parsed.scope === "studio"
            ? Promise.resolve({ items: [], page: 1, totalPages: 1 })
            : searchMovies(effective, { signal: controller.signal, page: 1, includeMeta: true }),
          parsed.scope === "collection" || parsed.scope === "theme" || parsed.scope === "studio"
            ? Promise.resolve([])
            : searchActors(effective, { signal: controller.signal }),
          parsed.scope === "actor" || parsed.scope === "theme" || parsed.scope === "studio"
            ? Promise.resolve([])
            : searchCollections(effective, { signal: controller.signal }),
          parsed.scope === "actor" || parsed.scope === "collection" || parsed.scope === "studio"
            ? Promise.resolve([])
            : searchKeywords(effective, { signal: controller.signal }),
          parsed.scope === "actor" || parsed.scope === "collection" || parsed.scope === "theme"
            ? Promise.resolve([])
            : searchCompanies(effective, { signal: controller.signal }),
        ]);

        if (controller.signal.aborted) return;

        const results = moviePayload?.items || [];
        setSearchPage(moviePayload?.page || 1);
        setSearchTotalPages(Math.min(moviePayload?.totalPages || 1, 20));
        setActorResults(Array.isArray(people) ? people : []);
        setCollectionResults(Array.isArray(collections) ? collections : []);
        setKeywordResults(Array.isArray(keywords) ? keywords : []);
        setCompanyResults(Array.isArray(companies) ? companies : []);

        if (Array.isArray(people)) {
          people.slice(0, 2).forEach((p) => {
            if (p?.id) prefetchActorById(p.id);
          });
        }

        if (Array.isArray(results) && results.length > 0) {
          const seen = new Set();
          const merged = [];
          for (const item of [...results, ...immediateMatches]) {
            const id = String(item.id || item.tmdbId || "");
            const typePrefix = item.mediaType === "tv" || item.isTV ? "tv" : "movie";
            const key = `${typePrefix}:${id}`;
            if (id && !seen.has(key)) {
              seen.add(key);
              merged.push(item);
            }
          }
          let scoped = merged;
          if (parsed.scope === "movie") scoped = scoped.filter((m) => !(m.mediaType === "tv" || m.isTV));
          else if (parsed.scope === "tv") scoped = scoped.filter((m) => Boolean(m.mediaType === "tv" || m.isTV));
          else if (parsed.scope === "anime") scoped = scoped.filter((m) => matchesGenreLabel(m.genres || [m.genre], "Animation"));
          else if (parsed.scope === "bollywood") {
            scoped = scoped.filter((m) => String(m.originalLanguage || m.original_language || "").toLowerCase() === "hi");
          }
          setSearchResults(scoped);
          setSearchError("");
          if (clean.length >= 2) setSearchHistory(addSearchHistory(clean));
        } else if (immediateMatches.length === 0) {
          setSearchResults([]);
          const suggestions = getDidYouMeanSuggestions(effective, [...localCatalogue, ...recommendations], 4);
          setDidYouMean(suggestions);
          setSearchError(`No exact matches for "${clean}". Try one of the suggestions below.`);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (immediateMatches.length === 0) {
          setSearchError("Search service temporarily unreachable. Showing recommendations below.");
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 280);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      controller.abort();
    };
  }, [query, searchRefreshTick, localCatalogue, recommendations, preferences, activeProfile?.id, updateParams]);

  const loadMoreSearch = async () => {
    if (loadingMoreSearch || searchPage >= searchTotalPages) return;
    const nextPage = searchPage + 1;
    setLoadingMoreSearch(true);
    try {
      let data = { items: [], page: nextPage, totalPages: searchTotalPages };
      if (activeEntity?.kind === "keyword") {
        data = await discoverByKeywordId(activeEntity.id, { page: nextPage });
      } else if (activeEntity?.kind === "company") {
        data = await discoverByCompanyId(activeEntity.id, { page: nextPage });
      } else if (parsedQuery.hasNlFilters && parsedQuery.nlFilters) {
        const merged = { ...DEFAULT_FILTERS, ...parsedQuery.nlFilters };
        const req = buildDiscoverRequest(merged, preferences, activeProfile?.id || "");
        data = await tmdbList(req.path, { ...req.params, page: nextPage }, { isTv: req.isTv });
      } else {
        const effective = parsedQuery.resolvedAlias || parsedQuery.cleanQuery || query.trim();
        data = await searchMovies(effective, { page: nextPage, includeMeta: true });
      }
      setSearchResults((prev) => {
        const seen = new Set(prev.map((m) => `${m.mediaType || (m.isTV ? "tv" : "movie")}:${m.id || m.tmdbId}`));
        const additions = (data.items || []).filter((m) => {
          const k = `${m.mediaType || (m.isTV ? "tv" : "movie")}:${m.id || m.tmdbId}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        return [...prev, ...additions];
      });
      setSearchPage(data.page || nextPage);
      setSearchTotalPages(Math.min(data.totalPages || searchTotalPages, 20));
    } finally {
      setLoadingMoreSearch(false);
    }
  };

  const handleSelectKeyword = async (kw) => {
    setActiveEntity({ kind: "keyword", id: kw.id, name: kw.name });
    setIsSearching(true);
    setSearchError("");
    try {
      const data = await discoverByKeywordId(kw.id, { page: 1 });
      setSearchResults(data.items || []);
      setSearchPage(1);
      setSearchTotalPages(Math.min(data.totalPages || 1, 20));
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectCompany = async (comp) => {
    setActiveEntity({ kind: "company", id: comp.id, name: comp.name });
    setIsSearching(true);
    setSearchError("");
    try {
      const data = await discoverByCompanyId(comp.id, { page: 1 });
      setSearchResults(data.items || []);
      setSearchPage(1);
      setSearchTotalPages(Math.min(data.totalPages || 1, 20));
    } finally {
      setIsSearching(false);
    }
  };

  const handleToggleVoice = () => {
    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) return;
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setIsListening(true);
      rec.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setQuery(transcript);
          setSearchHistory(addSearchHistory(transcript));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleApplyParsedFilters = () => {
    if (!parsedQuery.nlFilters) return;
    const next = { ...DEFAULT_FILTERS, ...parsedQuery.nlFilters };
    setFilters(next);
    setFiltersOpen(true);
    setQuery("");
    updateParams((params) => {
      params.delete("q");
      writeFiltersToParams(params, next);
      params.set("filters", "1");
    });
  };

  const handleSavePreset = (e) => {
    e.preventDefault();
    const label = presetName.trim();
    if (!label) return;
    setPresets(saveFilterPreset(label, filters));
    setPresetName("");
    setShowSavePreset(false);
  };

  const handleApplyPreset = (preset) => {
    const next = { ...DEFAULT_FILTERS, ...preset.filters };
    setFilters(next);
    setQuery("");
    updateParams((params) => {
      params.delete("q");
      writeFiltersToParams(params, next);
    });
  };

  // Filtered search results by type, genre, advanced filters, and Kids profile safety
  const filteredSearchResults = useMemo(() => {
    const base = searchResults.filter((m) => {
      const isTv = Boolean(m.mediaType === "tv" || m.isTV);
      if (activeType === "movie" && isTv) return false;
      if (activeType === "tv" && !isTv) return false;
      if (activeType === "anime" && !matchesGenreLabel(m.genres || [m.genre], "Animation")) return false;

      if (activeGenre !== "All" && !matchesGenreLabel(m.genres || [m.genre], activeGenre)) {
        return false;
      }
      return matchesClientFilters(m, filters);
    });
    return filterForKidsProfile(base, isKidsProfile);
  }, [searchResults, activeType, activeGenre, filters, isKidsProfile]);

  // Filtered recommendations by type, genre, and Kids profile safety
  const filteredRecommendations = useMemo(() => {
    const base = recommendations.filter((m) => {
      const isTv = Boolean(m.mediaType === "tv" || m.isTV);
      if (activeType === "movie" && isTv) return false;
      if (activeType === "tv" && !isTv) return false;
      if (activeType === "anime" && !matchesGenreLabel(m.genres || [m.genre], "Animation")) return false;
      if (activeGenre !== "All" && !matchesGenreLabel(m.genres || [m.genre], activeGenre)) return false;
      return true;
    });
    return filterForKidsProfile(base, isKidsProfile);
  }, [recommendations, activeType, activeGenre, isKidsProfile]);

  const handleSelectMovie = (movie) => {
    setRecentTitles(recordRecentClickedTitle(movie));
    if (query.trim()) setSearchHistory(addSearchHistory(query.trim()));
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: { movie, mediaType: isTv ? "tv" : "movie", isTV: isTv },
    });
  };

  const handlePlayMovie = (movie) => {
    setRecentTitles(recordRecentClickedTitle(movie));
    if (query.trim()) setSearchHistory(addSearchHistory(query.trim()));
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}?play=true${isTv ? "&type=tv&season=1&episode=1" : ""}`, {
      state: { movie, mediaType: isTv ? "tv" : "movie", isTV: isTv },
    });
  };

  const handleTypePillClick = (typeId) => {
    setActiveType(typeId);
    if (!query.trim()) {
      loadRecommendations(activeGenre, typeId);
    }
  };

  const handleGenrePillClick = (genre) => {
    setActiveGenre(genre);
    if (!query.trim()) {
      loadRecommendations(genre, activeType);
    }
  };

  const handleClearSearch = () => {
    setQuery("");
    setSearchResults([]);
    setSearchError("");
    updateParams((params) => params.delete("q"));
    searchInputRef.current?.focus();
  };

  return (
    <div className="search-page-root">
      <Navbar />

      <main className="search-page-container">
        {/* COLOROS 17 LIQUID GLASS HERO & OVAL SEARCH BAR */}
        <section className="search-glass-hero" aria-label="Search cinema and series">
          <div className="search-hero-inner">
            <div className="search-hero-eyebrow">
              <Sparkles size={13} className="eyebrow-sparkle" />
              <span>DISCOVER CINEMA &amp; SERIES</span>
            </div>

            <h1 className="search-hero-heading">
              Find anything. Stream anywhere.
            </h1>

            <p className="search-hero-subheading">
              Search films, series, anime, and cast across the world&apos;s catalogue.
            </p>

            {/* OVAL LIQUID GLASS SEARCH BAR */}
            <div className="search-input-shell">
              <div className="search-icon-box">
                <Search size={21} className="search-lens-icon" />
              </div>

              <input
                ref={searchInputRef}
                type="text"
                className="search-main-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && parsedQuery.directId?.kind === "tmdb") {
                    e.preventDefault();
                    navigate(
                      `/movie/${parsedQuery.directId.id}${parsedQuery.directId.mediaType === "tv" ? "?type=tv" : ""}`
                    );
                  }
                }}
                placeholder="Search titles, cast, themes, tt-ID, or try '90s cozy mystery'..."
                autoFocus
                autoComplete="off"
                spellCheck="false"
              />

              {speechSupported && (
                <button
                  type="button"
                  className={`cvsf-voice-btn ${isListening ? "is-listening" : ""}`}
                  onClick={handleToggleVoice}
                  aria-label={isListening ? "Stop voice search" : "Search by voice"}
                  title={isListening ? "Listening... click to stop" : "Search by voice"}
                >
                  {isListening ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
              )}

              {query ? (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <X size={18} />
                </button>
              ) : (
                <div className="search-shortcut-hint" title="Press / anywhere to focus">
                  <span className="shortcut-key">/</span>
                </div>
              )}
            </div>

            {/* Smart parsed intent banner (alias, scopes, natural language, direct ID) */}
            {query.trim() && (parsedQuery.chips.length > 0 || parsedQuery.resolvedAlias || parsedQuery.directId?.kind === "tmdb") && (
              <div className="cvsf-smart-bar">
                <Sparkles size={13} />
                {parsedQuery.resolvedAlias && (
                  <span className="cvsf-smart-chip is-alias">
                    Alias &rarr; <strong>{parsedQuery.resolvedAlias}</strong>
                  </span>
                )}
                {parsedQuery.chips.map((chip) => (
                  <span key={chip} className="cvsf-smart-chip">{chip}</span>
                ))}
                {parsedQuery.directId?.kind === "tmdb" && (
                  <button
                    type="button"
                    className="cvsf-smart-action"
                    onClick={() =>
                      navigate(
                        `/movie/${parsedQuery.directId.id}${parsedQuery.directId.mediaType === "tv" ? "?type=tv" : ""}`
                      )
                    }
                  >
                    Open title &rarr;
                  </button>
                )}
                {parsedQuery.nlFilters && !parsedQuery.directId && (
                  <button
                    type="button"
                    className="cvsf-smart-action"
                    onClick={handleApplyParsedFilters}
                  >
                    Apply as filters
                  </button>
                )}
              </div>
            )}

            {/* Quick empty-state history & trending chips */}
            {!query.trim() && (
              <div className="cvsf-hero-chips-stack">
                {searchHistory.length > 0 && (
                  <div className="cvsf-chips-group">
                    <span className="cvsf-chips-label">
                      <History size={12} /> Recent
                    </span>
                    <div className="cvsf-chips-list">
                      {searchHistory.map((item) => (
                        <div key={item} className="cv-search-history-chip">
                          <button
                            type="button"
                            className="cv-history-chip-text"
                            onClick={() => setQuery(item)}
                          >
                            {item}
                          </button>
                          <button
                            type="button"
                            className="cv-history-chip-x"
                            aria-label={`Remove ${item} from search history`}
                            onClick={() => setSearchHistory(removeSearchHistoryItem(item))}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="cvsf-clear-history-btn"
                        onClick={() => setSearchHistory(clearSearchHistory())}
                      >
                        <Trash2 size={11} /> Clear all
                      </button>
                    </div>
                  </div>
                )}

                <div className="cvsf-chips-group">
                  <span className="cvsf-chips-label">
                    <TrendingUp size={12} /> Try
                  </span>
                  <div className="cvsf-chips-list">
                    {TRENDING_SEARCH_CHIPS.map((term) => (
                      <button
                        key={term}
                        type="button"
                        className="cv-trending-chip"
                        onClick={() => setQuery(term)}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* COLOROS 17 LIQUID GLASS DISCOVERY FILTER PANEL */}
        <section className="search-glass-panel search-discovery-bar">
          <div>
            <span className="section-eyebrow">
              <Sparkles size={12} />
              EXPLORE BY TYPE &amp; GENRE
            </span>
            <h2>
              {query.trim()
                ? `Searching for "${query.trim()}"`
                : activeGenre !== "All"
                ? `${activeGenre} Titles`
                : "Browse Worldwide Catalogue"}
            </h2>
          </div>

          <div className="search-controls-toolbar">
            <div className="search-type-toggle">
              {TYPE_FILTERS.map((type) => {
                const Icon = type.icon;
                const isActive = activeType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    className={`search-type-pill ${isActive ? "active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => handleTypePillClick(type.id)}
                  >
                    <Icon size={14} />
                    <span>{type.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="search-genre-pills-row">
              {GENRE_PILLS.map((genre) => {
                const isActive = activeGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    className={`search-genre-pill ${isActive ? "active" : ""}`}
                    onClick={() => handleGenrePillClick(genre)}
                  >
                    {genre === "All" && <Compass size={12} />}
                    {genre}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className={`cvsf-toggle ${filtersOpen ? "open" : ""} ${activeFilterCount > 0 ? "has-active" : ""}`}
              aria-expanded={filtersOpen}
              aria-controls="search-filters-panel"
              onClick={toggleFiltersPanel}
            >
              <SlidersHorizontal size={15} />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="cvsf-count" aria-label={`${activeFilterCount} active`}>
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </section>

        {filtersOpen && (
          <section
            id="search-filters-panel"
            className="search-glass-panel cvsf-panel"
            aria-label="Advanced filters"
          >
            <div className="cvsf-grid">
              <fieldset className="cvsf-field">
                <legend className="cvf-label">Type</legend>
                <div className="cvf-row">
                  {[
                    { id: "movie", label: "Movies" },
                    { id: "tv", label: "Series" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="cvf-chip"
                      aria-pressed={filters.type === opt.id}
                      onClick={() => applyFilters({ type: filters.type === opt.id ? "" : opt.id })}
                    >
                      {opt.id === "movie" ? <Film size={13} /> : <Tv size={13} />}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="cvsf-field">
                <legend className="cvf-label">Release year</legend>
                <div className="cvsf-year-row">
                  <input
                    type="number"
                    inputMode="numeric"
                    className="cvf-input"
                    placeholder="From"
                    aria-label="From year"
                    min={1900}
                    max={2100}
                    value={filters.yearFrom}
                    onChange={(e) => applyFilters({ yearFrom: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    className="cvf-input"
                    placeholder="To"
                    aria-label="To year"
                    min={1900}
                    max={2100}
                    value={filters.yearTo}
                    onChange={(e) => applyFilters({ yearTo: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                  />
                </div>
              </fieldset>

              <label className="cvf-label cvsf-field">
                Max runtime
                <select
                  className="cvf-select"
                  value={filters.type === "tv" ? 0 : filters.runtime}
                  disabled={filters.type === "tv"}
                  onChange={(e) => applyFilters({ runtime: Number(e.target.value) })}
                >
                  <option value={0}>Any length</option>
                  {RUNTIME_OPTIONS.map((min) => (
                    <option key={min} value={min}>
                      Up to {min} min
                    </option>
                  ))}
                </select>
                {filters.type === "tv" && <span className="cvsf-note">Movies only</span>}
              </label>

              <label className="cvf-label cvsf-field">
                Original language
                <select
                  className="cvf-select"
                  value={filters.lang}
                  onChange={(e) => applyFilters({ lang: e.target.value })}
                >
                  <option value="">Any language</option>
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cvf-label cvsf-field">
                Minimum rating
                <select
                  className="cvf-select"
                  value={filters.minRating}
                  onChange={(e) => applyFilters({ minRating: Number(e.target.value) })}
                >
                  <option value={0}>Any rating</option>
                  {RATING_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}+ on TMDB
                    </option>
                  ))}
                </select>
              </label>

              <label className="cvf-label cvsf-field">
                Sort by
                <select
                  className="cvf-select"
                  value={filters.sort}
                  onChange={(e) => applyFilters({ sort: e.target.value })}
                >
                  {SORT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="cvsf-field cvsf-genres">
              <legend className="cvf-label">
                Genres <span className="cvsf-note">(titles must match all selected)</span>
              </legend>
              <div className="cvf-row">
                {genreOptionsFor(filters.type).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="cvf-chip"
                    aria-pressed={filters.genres.includes(g.id)}
                    onClick={() => toggleGenreFilter(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="cvsf-footer">
              {hasServices ? (
                <label className="cvsf-switch">
                  <input
                    type="checkbox"
                    checked={filters.mine}
                    onChange={(e) => applyFilters({ mine: e.target.checked })}
                  />
                  <span className="cvsf-switch-track" aria-hidden="true" />
                  <span>Only on my services</span>
                </label>
              ) : (
                <Link to="/settings" className="cvsf-services-link">
                  Only on my services: pick your streaming services in Settings
                </Link>
              )}

              <div className="cvf-row">
                {!filters.type && !hasTextQuery && activeFilterCount > 0 && (
                  <span className="cvsf-note">Browsing movies. Pick Series to browse shows.</span>
                )}
                {activeFilterCount > 0 && !showSavePreset && (
                  <button
                    type="button"
                    className="cvf-btn cvf-btn-sm"
                    onClick={() => setShowSavePreset(true)}
                  >
                    <Bookmark size={13} />
                    Save preset
                  </button>
                )}
                <button
                  type="button"
                  className="cvf-btn cvf-btn-ghost cvf-btn-sm"
                  onClick={clearFilters}
                  disabled={activeFilterCount === 0 && !filters.mine}
                >
                  <X size={14} />
                  Clear filters
                </button>
              </div>
            </div>

            {showSavePreset && (
              <form className="cvsf-preset-form" onSubmit={handleSavePreset}>
                <input
                  type="text"
                  className="cvf-input"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder='Name this preset (e.g. "Hindi Thrillers 2020+")'
                  maxLength={40}
                  autoFocus
                />
                <button type="submit" className="cvf-btn cvf-btn-sm cvf-btn-primary" disabled={!presetName.trim()}>
                  Save
                </button>
                <button
                  type="button"
                  className="cvf-btn cvf-btn-sm cvf-btn-ghost"
                  onClick={() => {
                    setShowSavePreset(false);
                    setPresetName("");
                  }}
                >
                  Cancel
                </button>
              </form>
            )}

            {presets.length > 0 && (
              <div className="cvsf-presets-bar">
                <span className="cvsf-chips-label">
                  <Bookmark size={12} /> Saved presets
                </span>
                <div className="cvsf-chips-list">
                  {presets.map((preset) => (
                    <div key={preset.id} className="cv-search-history-chip is-preset">
                      <button
                        type="button"
                        className="cv-history-chip-text"
                        onClick={() => handleApplyPreset(preset)}
                      >
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        className="cv-history-chip-x"
                        aria-label={`Delete preset ${preset.name}`}
                        onClick={() => setPresets(deleteFilterPreset(preset.id))}
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {hasTextQuery && activeFilterCount > 0 && (
              <p className="cvsf-hint" role="note">
                Filters refine your search results by type, year, rating, language and genre. Streaming-service and
                runtime filters only apply when browsing without a search term.
              </p>
            )}
          </section>
        )}

        {discoverActive && (
          <section className="search-glass-panel search-results-section cvsf-results" aria-live="polite">
            <div className="search-section-header">
              <div className="search-section-title-wrap">
                <h2 className="search-section-title">
                  Filtered {discoverRequest?.mediaType === "tv" ? "series" : "movies"}
                </h2>
                <span className="search-results-badge">
                  {discoverLoading ? (
                    <span className="searching-indicator">
                      <RefreshCw size={12} className="spin-animate" /> Updating results...
                    </span>
                  ) : (
                    `${discoverState.totalResults.toLocaleString()} ${discoverState.totalResults === 1 ? "title" : "titles"} found`
                  )}
                </span>
              </div>
              <button type="button" className="cvf-btn cvf-btn-ghost cvf-btn-sm" onClick={clearFilters}>
                <X size={14} />
                Clear filters
              </button>
            </div>

            {discoverLoading && discoverState.items.length === 0 ? (
              <div className="search-movies-grid" aria-hidden="true">
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className="cvf-skeleton cvsf-skeleton" />
                ))}
              </div>
            ) : !discoverLoading && discoverState.items.length === 0 ? (
              <div className="search-empty-card glass-panel">
                <SlidersHorizontal size={40} className="empty-icon" />
                <h3>No titles match these filters</h3>
                <p>{discoverState.error || "Try widening the year range, lowering the rating or removing a genre."}</p>
                <button type="button" className="search-reset-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className={`search-movies-grid ${discoverLoading ? "cvsf-stale" : ""}`}>
                  {discoverState.items.map((movie) => (
                    <MovieCard
                      key={`disc-${movie.mediaType}-${movie.id}`}
                      movie={movie}
                      onSelect={handleSelectMovie}
                      onPlay={handlePlayMovie}
                      isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id))}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
                {!discoverLoading && discoverState.page < discoverState.totalPages && (
                  <div className="cvsf-load-more">
                    <button
                      type="button"
                      className="cvf-btn"
                      onClick={loadMoreDiscover}
                      disabled={loadingMore}
                    >
                      {loadingMore ? <RefreshCw size={14} className="spin-animate" /> : null}
                      {loadingMore ? "Loading..." : "Load more"}
                    </button>
                  </div>
                )}
                {discoverState.error && discoverState.items.length > 0 && (
                  <p className="cvsf-hint">{discoverState.error}</p>
                )}
              </>
            )}
          </section>
        )}

        {/* RECENTLY CLICKED TITLES (when empty) */}
        {!query.trim() && !discoverActive && recentTitles.length > 0 && (
          <section className="search-glass-panel cvsf-recent-section" aria-label="Recently opened titles">
            <div className="search-section-header">
              <div className="search-section-title-wrap">
                <h2 className="search-section-title">Recently Opened</h2>
                <span className="search-results-badge">{recentTitles.length} titles</span>
              </div>
              <button
                type="button"
                className="cvf-btn cvf-btn-ghost cvf-btn-sm"
                onClick={() => setRecentTitles(clearRecentClickedTitles())}
              >
                <Trash2 size={13} /> Clear
              </button>
            </div>
            <div className="search-movies-grid">
              {filterForKidsProfile(recentTitles, isKidsProfile).slice(0, 6).map((movie) => (
                <MovieCard
                  key={`recent-${movie.mediaType}-${movie.id}`}
                  movie={movie}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlayMovie}
                  isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id || movie.tmdbId))}
                  onToggleWatchlist={toggleWatchlist}
                />
              ))}
            </div>
          </section>
        )}

        {/* SEARCH RESULTS SECTION (If Query is Active) */}
        {query.trim().length > 0 && (
          <section className="search-glass-panel search-results-section">
            <div className="search-section-header">
              <div className="search-section-title-wrap">
                <h2 className="search-section-title">
                  {activeEntity ? (
                    <>
                      {activeEntity.kind === "keyword" ? "Theme" : "Studio"}:{" "}
                      <span className="highlight-query">&ldquo;{activeEntity.name}&rdquo;</span>
                    </>
                  ) : (
                    <>
                      Results for <span className="highlight-query">&ldquo;{query.trim()}&rdquo;</span>
                    </>
                  )}
                </h2>
                <span className="search-results-badge">
                  {isSearching ? (
                    <span className="searching-indicator">
                      <RefreshCw size={12} className="spin-animate" /> Searching worldwide...
                    </span>
                  ) : (
                    `${filteredSearchResults.length} ${filteredSearchResults.length === 1 ? "title" : "titles"} shown`
                  )}
                </span>
              </div>
              {activeEntity && (
                <button
                  type="button"
                  className="cvf-btn cvf-btn-ghost cvf-btn-sm"
                  onClick={() => {
                    setActiveEntity(null);
                    setSearchRefreshTick((t) => t + 1);
                  }}
                >
                  <X size={14} /> Reset {activeEntity.kind}
                </button>
              )}
            </div>

            {/* Collections / Franchises */}
            {collectionResults.length > 0 && !activeEntity && (
              <div className="search-actors-block">
                <h3 className="search-actors-heading">
                  <Layers size={15} />
                  <span>Franchises &amp; Collections</span>
                </h3>
                <div className="search-actors-row">
                  {collectionResults.map((col) => (
                    <button
                      key={`col-${col.id}`}
                      type="button"
                      className="search-actor-pill glass-card"
                      onClick={() => navigate(`/collection/${col.id}`)}
                    >
                      {col.poster ? (
                        <img src={col.poster} alt={col.name} className="search-actor-avatar is-poster" loading="lazy" />
                      ) : (
                        <Layers size={18} />
                      )}
                      <div className="search-actor-meta">
                        <span className="search-actor-name">{col.name}</span>
                        <span className="search-actor-dept">Collection · Watch order</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Themes / Keywords & Studios / Companies */}
            {(keywordResults.length > 0 || companyResults.length > 0) && (
              <div className="cvsf-entity-row">
                {keywordResults.length > 0 && (
                  <div className="cvsf-entity-group">
                    <span className="cvsf-chips-label">
                      <Tag size={12} /> Themes
                    </span>
                    <div className="cvsf-chips-list">
                      {keywordResults.map((kw) => (
                        <button
                          key={`kw-${kw.id}`}
                          type="button"
                          className={`cv-trending-chip ${activeEntity?.kind === "keyword" && activeEntity.id === kw.id ? "is-selected" : ""}`}
                          onClick={() => handleSelectKeyword(kw)}
                        >
                          {kw.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {companyResults.length > 0 && (
                  <div className="cvsf-entity-group">
                    <span className="cvsf-chips-label">
                      <Building2 size={12} /> Studios
                    </span>
                    <div className="cvsf-chips-list">
                      {companyResults.map((comp) => (
                        <button
                          key={`comp-${comp.id}`}
                          type="button"
                          className={`cv-trending-chip ${activeEntity?.kind === "company" && activeEntity.id === comp.id ? "is-selected" : ""}`}
                          onClick={() => handleSelectCompany(comp)}
                        >
                          {comp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {actorResults.length > 0 && (
              <div className="search-actors-block">
                <h3 className="search-actors-heading">
                  <User size={15} />
                  <span>Actors &amp; Creators</span>
                </h3>
                <div className="search-actors-row">
                  {actorResults.map((person) => (
                    <button
                      key={`person-${person.id}`}
                      type="button"
                      className="search-actor-pill glass-card"
                      onMouseEnter={() => prefetchActorById(person.id)}
                      onFocus={() => prefetchActorById(person.id)}
                      onTouchStart={() => prefetchActorById(person.id)}
                      onClick={() =>
                        navigate(`/actor/${person.id}`, {
                          state: {
                            actor: person,
                            from: `/search?q=${encodeURIComponent(query.trim())}`,
                          },
                        })
                      }
                    >
                      <img
                        src={person.profile}
                        alt={person.name}
                        className="search-actor-avatar"
                        loading="lazy"
                      />
                      <div className="search-actor-meta">
                        <span className="search-actor-name">{person.name}</span>
                        <span className="search-actor-dept">
                          {person.knownFor?.length > 0 ? person.knownFor[0] : person.department}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {filteredSearchResults.length > 0 ? (
              <>
                <div className="search-movies-grid">
                  {filteredSearchResults.map((movie) => (
                    <MovieCard
                      key={`res-${movie.mediaType || (movie.isTV ? "tv" : "movie")}-${movie.id || movie.tmdbId}`}
                      movie={movie}
                      onSelect={handleSelectMovie}
                      onPlay={handlePlayMovie}
                      isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id || movie.tmdbId))}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
                {searchPage < searchTotalPages && (
                  <div className="cvsf-load-more">
                    <button
                      type="button"
                      className="cvf-btn"
                      onClick={loadMoreSearch}
                      disabled={loadingMoreSearch}
                    >
                      {loadingMoreSearch ? <RefreshCw size={14} className="spin-animate" /> : null}
                      {loadingMoreSearch ? "Loading more..." : `Load more results (page ${searchPage + 1} of ${searchTotalPages})`}
                    </button>
                  </div>
                )}
              </>
            ) : !isSearching ? (
              <div className="search-empty-card glass-panel">
                <Film size={40} className="empty-icon" />
                <h3>No exact titles found</h3>
                <p>{searchError || `We couldn't find a title matching "${query}". Try a different spelling or explore our fresh recommendations below.`}</p>
                {didYouMean.length > 0 && (
                  <div className="cvsf-dym-wrap">
                    <span className="cvsf-chips-label">Did you mean:</span>
                    <div className="cvsf-chips-list">
                      {didYouMean.map((title) => (
                        <button
                          key={title}
                          type="button"
                          className="cv-trending-chip is-selected"
                          onClick={() => setQuery(title)}
                        >
                          {title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  className="search-reset-btn"
                  onClick={handleClearSearch}
                >
                  Clear search query
                </button>
              </div>
            ) : null}
          </section>
        )}

        {/* DYNAMIC AUTO-REFRESHING RECOMMENDATIONS SECTION */}
        {!discoverActive && (
        <section className="search-glass-panel search-recommendations-section">
          <div className="search-section-header">
            <div className="search-section-title-wrap">
              <div className="section-eyebrow-tag">
                <Flame size={13} />
                <span>FRESH CURATION</span>
              </div>
              <h2 className="search-section-title">
                {activeGenre !== "All" ? `Trending in ${activeGenre}` : "Recommended For You"}
              </h2>
              <span className="search-results-badge">
                Auto-shuffles on every visit or refresh
              </span>
            </div>

            {/* Refresh / Shuffle Button with Spinning Animation */}
            <button
              type="button"
              className={`search-shuffle-button ${isRefreshingRecs ? "is-refreshing" : ""}`}
              onClick={() => loadRecommendations()}
              disabled={isRefreshingRecs}
              title="Shuffle recommendations"
            >
              <RefreshCw size={15} className={isRefreshingRecs ? "spin-animate" : ""} />
              <span>Shuffle Recommendations</span>
            </button>
          </div>

          {/* Recommendations Grid */}
          <div className="search-movies-grid">
            {filteredRecommendations.map((movie) => (
              <MovieCard
                key={`rec-${movie.id || movie.tmdbId}`}
                movie={movie}
                onSelect={handleSelectMovie}
                onPlay={handlePlayMovie}
                isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id || movie.tmdbId))}
                onToggleWatchlist={toggleWatchlist}
              />
            ))}
          </div>
        </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
