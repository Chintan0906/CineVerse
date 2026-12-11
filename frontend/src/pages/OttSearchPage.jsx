import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Compass,
  Film,
  Loader2,
  Search,
  Sparkles,
  Tv,
  X,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieCard from "../components/movie/MovieCard";
import { useLibrary } from "../hooks/useLibrary";
import {
  OTT_CATEGORIES,
  OTT_GENRES,
  OTT_PROVIDERS,
  getOttLogoUrl,
  getOttProviderBySlug,
} from "../data/ottProviders";
import { discoverOttCatalog, searchOttCatalog } from "../services/movieService";

const CATEGORY_ICONS = {
  all: Sparkles,
  movies: Film,
  series: Tv,
  anime: Compass,
};

function OttSearchPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const provider = getOttProviderBySlug(slug);
  const { watchlist, toggleWatchlist } = useLibrary();

  const [query, setQuery] = useState(() => searchParams.get("q") || "");
  const [activeCategory, setActiveCategory] = useState(() => searchParams.get("category") || "all");
  const [activeGenre, setActiveGenre] = useState(() => searchParams.get("genre") || "All");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  const inputRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    if (provider) {
      document.title = `Search ${provider.name} | CineVerse`;
    }
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [provider]);

  useEffect(() => {
    const nextParams = {};
    if (query.trim()) nextParams.q = query.trim();
    if (activeCategory !== "all") nextParams.category = activeCategory;
    if (activeGenre !== "All") nextParams.genre = activeGenre;
    setSearchParams(nextParams, { replace: true });
  }, [query, activeCategory, activeGenre, setSearchParams]);

  useEffect(() => {
    if (!provider) {
      setResults([]);
      setLoading(false);
      return undefined;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    let active = true;
    const clean = query.trim();
    setLoading(true);

    debounceRef.current = setTimeout(() => {
      const fetcher = clean
        ? searchOttCatalog(provider.slug, clean, activeCategory)
        : discoverOttCatalog(provider.slug, {
            category: activeCategory,
            genre: activeGenre,
          });

      fetcher
        .then((items) => {
          if (active) setResults(Array.isArray(items) ? items : []);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, clean ? 280 : 40);

    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [provider, query, activeCategory, activeGenre]);

  const displayedResults = useMemo(() => {
    if (!query.trim() || activeGenre === "All") return results;
    const target = activeGenre.toLowerCase();
    return results.filter((item) =>
      (item.genres || [item.genre]).some((g) => String(g || "").toLowerCase().includes(target))
    );
  }, [results, query, activeGenre]);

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

  if (!provider) {
    return (
      <div className="search-page-root">
        <Navbar />
        <main className="search-page-container">
          <div className="empty-state">
            <h2>OTT Platform Not Found</h2>
            <p>Choose a streaming platform from the CineVerse home page.</p>
            <button type="button" className="btn-primary" onClick={() => navigate("/")}>
              Back to Home
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="search-page-root">
      <Navbar onSearch={() => inputRef.current?.focus()} />

      <main className="search-page-container">
        <section className="search-glass-hero" aria-label={`Search ${provider.name}`}>
          <div className="search-hero-inner">
            <div className="ott-hub-header-meta" style={{ justifyContent: "center", marginBottom: "14px" }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigate(`/ott/${provider.slug}`)}
                style={{ padding: "8px 14px", fontSize: "13px" }}
              >
                <ArrowLeft size={15} />
                <span>Back to {provider.name}</span>
              </button>

              <div className="ott-hub-badge-pill">
                <img src={getOttLogoUrl(provider)} alt={`${provider.name} logo`} />
                <span>{provider.name} Exclusive Search</span>
              </div>
            </div>

            <div className="search-hero-eyebrow">
              <Sparkles size={13} className="eyebrow-sparkle" />
              <span>VERIFIED ON {provider.name.toUpperCase()}</span>
            </div>

            <h1 className="search-hero-heading">Search {provider.name}</h1>

            <p className="search-hero-subheading">
              Find movies, web series &amp; anime available exclusively on {provider.name}.
            </p>

            <div className="search-input-shell">
              <div className="search-icon-box">
                <Search size={21} className="search-lens-icon" />
              </div>

              <input
                ref={inputRef}
                type="text"
                className="search-main-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search movies, series or anime on ${provider.name}...`}
                aria-label={`Search ${provider.name} catalog`}
                autoFocus
                autoComplete="off"
                spellCheck="false"
              />

              {query && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* CATEGORY & GENRE SELECTION FOR THIS OTT */}
        <section className="search-glass-panel search-discovery-bar">
          <div>
            <span className="section-eyebrow">
              <Sparkles size={12} />
              {provider.name.toUpperCase()} CATEGORY &amp; GENRE SELECTION
            </span>
            <h2>
              {query.trim()
                ? `${provider.name} results for "${query.trim()}"`
                : `Browse ${provider.name} · ${OTT_CATEGORIES.find((c) => c.id === activeCategory)?.label}`}
            </h2>
          </div>

          <div className="search-controls-toolbar">
            <div className="search-type-toggle" role="tablist" aria-label="Category selection">
              {OTT_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id] || Sparkles;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`search-type-pill ${activeCategory === cat.id ? "active" : ""}`}
                    aria-pressed={activeCategory === cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                  >
                    <Icon size={14} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="search-genre-pills-row">
              {OTT_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  className={`search-genre-pill ${activeGenre === genre ? "active" : ""}`}
                  aria-pressed={activeGenre === genre}
                  onClick={() => setActiveGenre(genre)}
                >
                  {genre === "All" && <Compass size={12} />}
                  {genre}
                </button>
              ))}
            </div>

            <div className="ott-switcher-rail" aria-label="Switch OTT search">
              {OTT_PROVIDERS.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  className={`ott-switcher-chip ${item.slug === provider.slug ? "active" : ""}`}
                  onClick={() =>
                    navigate(
                      `/ott/${item.slug}/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`
                    )
                  }
                >
                  <img src={getOttLogoUrl(item)} alt="" aria-hidden="true" />
                  <span>{item.shortName}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* OTT SEARCH RESULTS GRID */}
        <section className="search-glass-panel search-results-section">
          <div className="search-section-header">
            <div className="search-section-title-wrap">
              <h2 className="search-section-title">
                {query.trim()
                  ? `${provider.name} Matches`
                  : `${OTT_CATEGORIES.find((c) => c.id === activeCategory)?.label} on ${provider.name}`}
              </h2>
              <span className="search-result-badge">
                {loading ? "Checking..." : `${displayedResults.length} titles`}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="search-loading-state" style={{ textAlign: "center", padding: "60px 20px" }}>
              <Loader2 size={34} className="cv-spin-loader" style={{ margin: "0 auto 12px", color: "#ffffff" }} />
              <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "14px" }}>
                Verifying availability on {provider.name}...
              </p>
            </div>
          ) : displayedResults.length > 0 ? (
            <div className="search-results-grid">
              {displayedResults.map((movie, idx) => (
                <MovieCard
                  key={`${movie.mediaType || (movie.isTV ? "tv" : "movie")}-${movie.id}-${idx}`}
                  movie={movie}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlayMovie}
                  isSaved={watchlist.some(
                    (saved) => String(typeof saved === "object" ? saved.id : saved) === String(movie.id)
                  )}
                  onToggleWatchlist={toggleWatchlist}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Search size={28} />
              <div>
                <h3>No matches on {provider.name}</h3>
                <p>
                  {query.trim()
                    ? `"${query.trim()}" is not currently listed on ${provider.name}${activeCategory !== "all" ? ` under ${activeCategory}` : ""}.`
                    : `No titles found under ${activeGenre} on ${provider.name}.`}
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setQuery("");
                  setActiveCategory("all");
                  setActiveGenre("All");
                }}
              >
                Reset {provider.name} Filters
              </button>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default OttSearchPage;
