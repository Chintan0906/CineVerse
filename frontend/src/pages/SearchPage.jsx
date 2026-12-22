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
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieCard from "../components/movie/MovieCard";
import {
  searchMovies,
  searchActors,
  getRecommendedDiscoveries,
  getMovies,
  prefetchActorById,
  matchesGenreLabel,
} from "../services/movieService";
import { useLibrary } from "../hooks/useLibrary";
import { usePreferences, LANGUAGE_OPTIONS, applyDiscoverSafety } from "../hooks/usePreferences";
import { tmdbList } from "../services/tmdbClient";
import { todayIso } from "../utils/reminders";
import "./SearchPage.css";
import "../styles/feature-search.css";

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
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [recommendations, setRecommendations] = useState([]);
  const [isRefreshingRecs, setIsRefreshingRecs] = useState(false);

  const [localCatalogue, setLocalCatalogue] = useState([]);
  const searchInputRef = useRef(null);
  const debounceTimerRef = useRef(null);

  const { watchlist, toggleWatchlist } = useLibrary();
  const { preferences, activeProfile } = usePreferences();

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

  // Execute Search (instant local match + debounced comprehensive TMDB search)
  useEffect(() => {
    const clean = query.trim();
    if (!clean) {
      setSearchResults([]);
      setActorResults([]);
      setIsSearching(false);
      setSearchError("");
      updateParams((params) => params.delete("q"));
      return;
    }

    updateParams((params) => params.set("q", clean));

    // 1. Instant local matching
    const qLower = clean.toLowerCase();
    const immediateMatches = localCatalogue.filter((m) => {
      const titleMatch = (m.title || "").toLowerCase().includes(qLower);
      const genreMatch = (m.genres || [m.genre || ""]).some((g) =>
        String(typeof g === "string" ? g : g?.name || "").toLowerCase().includes(qLower)
      );
      return titleMatch || genreMatch;
    });

    if (immediateMatches.length > 0) {
      setSearchResults(immediateMatches);
    }

    // 2. Debounced multi-database TMDB/OMDB search
    setIsSearching(true);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const [results, people] = await Promise.all([
          searchMovies(clean),
          searchActors(clean),
        ]);
        setActorResults(Array.isArray(people) ? people : []);
        if (Array.isArray(people)) {
          people.slice(0, 2).forEach((p) => {
            if (p?.id) prefetchActorById(p.id);
          });
        }
        if (Array.isArray(results) && results.length > 0) {
          // Merge deduplicated by mediaType + id so TV and Movie sharing an ID never collide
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
          setSearchResults(merged);
          setSearchError("");
        } else if (immediateMatches.length === 0) {
          setSearchResults([]);
          setSearchError(`No exact matches for "${clean}". Browse our recommendations below.`);
        }
      } catch (err) {
        if (immediateMatches.length === 0) {
          setSearchError("Search service temporarily unreachable. Showing recommendations below.");
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [query, localCatalogue, updateParams]);

  // Filtered search results by type and genre
  const filteredSearchResults = useMemo(() => {
    return searchResults.filter((m) => {
      const isTv = Boolean(m.mediaType === "tv" || m.isTV);
      if (activeType === "movie" && isTv) return false;
      if (activeType === "tv" && !isTv) return false;
      if (activeType === "anime" && !matchesGenreLabel(m.genres || [m.genre], "Animation")) return false;

      if (activeGenre !== "All" && !matchesGenreLabel(m.genres || [m.genre], activeGenre)) {
        return false;
      }
      return matchesClientFilters(m, filters);
    });
  }, [searchResults, activeType, activeGenre, filters]);

  // Filtered recommendations by type and genre
  const filteredRecommendations = useMemo(() => {
    return recommendations.filter((m) => {
      const isTv = Boolean(m.mediaType === "tv" || m.isTV);
      if (activeType === "movie" && isTv) return false;
      if (activeType === "tv" && !isTv) return false;
      if (activeType === "anime" && !matchesGenreLabel(m.genres || [m.genre], "Animation")) return false;
      if (activeGenre !== "All" && !matchesGenreLabel(m.genres || [m.genre], activeGenre)) return false;
      return true;
    });
  }, [recommendations, activeType, activeGenre]);

  const handleSelectMovie = (movie) => {
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: { movie, mediaType: isTv ? "tv" : "movie", isTV: isTv },
    });
  };

  const handlePlayMovie = (movie) => {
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
                placeholder="Search movies, TV shows, cast, anime, genres..."
                autoFocus
                autoComplete="off"
                spellCheck="false"
              />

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

        {/* SEARCH RESULTS SECTION (If Query is Active) */}
        {query.trim().length > 0 && (
          <section className="search-glass-panel search-results-section">
            <div className="search-section-header">
              <div className="search-section-title-wrap">
                <h2 className="search-section-title">
                  Results for <span className="highlight-query">“{query.trim()}”</span>
                </h2>
                <span className="search-results-badge">
                  {isSearching ? (
                    <span className="searching-indicator">
                      <RefreshCw size={12} className="spin-animate" /> Searching worldwide...
                    </span>
                  ) : (
                    `${filteredSearchResults.length} ${filteredSearchResults.length === 1 ? "title" : "titles"} found`
                  )}
                </span>
              </div>
            </div>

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
              <div className="search-movies-grid">
                {filteredSearchResults.map((movie) => (
                  <MovieCard
                    key={`res-${movie.id || movie.tmdbId}`}
                    movie={movie}
                    onSelect={handleSelectMovie}
                    onPlay={handlePlayMovie}
                    isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id || movie.tmdbId))}
                    onToggleWatchlist={toggleWatchlist}
                  />
                ))}
              </div>
            ) : !isSearching ? (
              <div className="search-empty-card glass-panel">
                <Film size={40} className="empty-icon" />
                <h3>No exact titles found</h3>
                <p>{searchError || `We couldn't find a title matching "${query}". Try a different spelling or explore our fresh recommendations below.`}</p>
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
