import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Loader2, Search, Sparkles } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import HeroSlideshow from "../components/hero/HeroSlideshow";
import MovieRow from "../components/movie/MovieRow";
import MovieCard from "../components/movie/MovieCard";
import { useLibrary } from "../hooks/useLibrary";
import {
  OTT_CATEGORIES,
  OTT_GENRES,
  OTT_PROVIDERS,
  getOttLogoUrl,
  getOttProviderBySlug,
} from "../data/ottProviders";
import { discoverOttCatalog, getOttCatalog } from "../services/movieService";
import "../components/hero/HeroSlideshow.css";

function OttPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const shellRef = useRef(null);

  const provider = getOttProviderBySlug(slug);
  const { watchlist, toggleWatchlist } = useLibrary();

  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inlineQuery, setInlineQuery] = useState("");

  const activeCategory = searchParams.get("category") || "all";
  const activeGenre = searchParams.get("genre") || "All";
  const activeSort = searchParams.get("sort") || "popular";

  const [filteredTitles, setFilteredTitles] = useState([]);
  const [filtering, setFiltering] = useState(false);

  const setFilterParam = (key, value, defaultValue) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value || value === defaultValue) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: "instant" });

    if (!provider) {
      setCatalog(null);
      setLoading(false);
      setError(`Platform "${slug}" was not found.`);
      return () => {
        active = false;
      };
    }

    document.title = `CineVerse | ${provider.name}`;
    setLoading(true);
    setError("");
    setInlineQuery("");

    getOttCatalog(provider.slug)
      .then((data) => {
        if (!active) return;
        setCatalog(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || `Unable to load ${provider.name} catalog right now.`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [slug, provider]);

  const isFilteredView =
    activeCategory !== "all" || activeGenre !== "All" || activeSort !== "popular";

  useEffect(() => {
    if (!provider || !isFilteredView) {
      setFilteredTitles([]);
      setFiltering(false);
      return undefined;
    }

    let active = true;
    setFiltering(true);

    discoverOttCatalog(provider.slug, {
      category: activeCategory,
      genre: activeGenre,
      sort: activeSort,
    })
      .then((list) => {
        if (active) setFilteredTitles(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setFilteredTitles([]);
      })
      .finally(() => {
        if (active) setFiltering(false);
      });

    return () => {
      active = false;
    };
  }, [provider, isFilteredView, activeCategory, activeGenre, activeSort]);

  const featuredList = useMemo(() => catalog?.featured || [], [catalog]);
  const hasHeroBackdrop = Boolean(!isFilteredView && !inlineQuery.trim() && featuredList.length > 0);

  // Scoped scroll blur on hero backdrop & text fade (keeping cards untouched for 60fps scroll)
  useEffect(() => {
    const el = shellRef.current;
    if (!el || !hasHeroBackdrop || loading || error) return undefined;

    const backdropEl = el.querySelector(".hero-fixed-backdrop");
    const heroEl = el.querySelector(".hero-slideshow");
    let rafId = 0;
    let lastProgress = -1;
    let scrollIdleTimer = 0;

    const updateScrollVars = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const vh = window.innerHeight || 900;
      const progress = Math.min(Math.max(y / (vh * 0.65), 0), 1);
      const qProgress = Math.round(progress * 12) / 12;
      if (qProgress === lastProgress) return;
      lastProgress = qProgress;

      const blurTarget = backdropEl || el;
      const heroTarget = heroEl || el;
      blurTarget.style.setProperty("--scroll-blur", `${(qProgress * 24).toFixed(0)}px`);
      blurTarget.style.setProperty("--scroll-brightness", `${(1 - qProgress * 0.56).toFixed(2)}`);
      blurTarget.style.setProperty("--scroll-scale", `${(1 + qProgress * 0.06).toFixed(3)}`);
      blurTarget.style.setProperty("--scroll-veil", `${(qProgress * 0.56).toFixed(2)}`);
      heroTarget.style.setProperty("--hero-shift", `${(-qProgress * 28).toFixed(1)}px`);
      heroTarget.style.setProperty("--hero-fade", `${(1 - qProgress * 0.72).toFixed(2)}`);
    };

    const onScroll = () => {
      if (!document.documentElement.classList.contains("is-scrolling")) {
        document.documentElement.classList.add("is-scrolling");
      }
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        document.documentElement.classList.remove("is-scrolling");
      }, 105);

      if (!rafId) rafId = window.requestAnimationFrame(updateScrollVars);
    };

    updateScrollVars();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      document.documentElement.classList.remove("is-scrolling");
    };
  }, [hasHeroBackdrop, loading, error]);

  // Ensure discovery bar & sections reveal smoothly
  useEffect(() => {
    const root = shellRef.current;
    if (!root || !hasHeroBackdrop || loading || error) return undefined;

    const mainEl = root.querySelector("main") || root;
    const targets = mainEl.querySelectorAll(".discovery-bar, .movie-section");
    targets.forEach((node) => node.classList.add("is-revealed"));
    return undefined;
  }, [hasHeroBackdrop, loading, error, catalog]);

  const handleSelectTitle = useCallback((movie) => {
    if (!movie) return;
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: { movie, mediaType: isTv ? "tv" : "movie", isTV: isTv },
    });
  }, [navigate]);

  const handlePlayTitle = useCallback((movie) => {
    if (!movie) return;
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}?play=true${isTv ? "&type=tv&season=1&episode=1" : ""}`, {
      state: { movie, mediaType: isTv ? "tv" : "movie", isTV: isTv },
    });
  }, [navigate]);

  const isSaved = (movieId) =>
    watchlist.some((saved) => String(typeof saved === "object" ? saved.id : saved) === String(movieId));

  const inlineFilteredCatalog = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    if (!q) return [];
    return (catalog?.allTitles || []).filter((item) => {
      const matchesTitle = (item.title || "").toLowerCase().includes(q);
      if (!matchesTitle) return false;
      const isTv = Boolean(item.mediaType === "tv" || item.isTV);
      if (activeCategory === "movies" && isTv) return false;
      if (activeCategory === "series" && !isTv) return false;
      if (activeCategory === "anime" && !(item.genres || []).some((g) => g.toLowerCase() === "animation")) {
        return false;
      }
      return true;
    });
  }, [inlineQuery, catalog, activeCategory]);

  if (!provider) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="catalogue" style={{ paddingTop: "120px" }}>
          <div className="empty-state">
            <h2>OTT Platform Not Found</h2>
            <p>{error}</p>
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
    <div
      ref={shellRef}
      className={`app-shell ${hasHeroBackdrop ? "has-hero-backdrop" : ""}`}
    >
      <Navbar
        onHome={() => navigate("/")}
        onSearch={() => navigate(`/ott/${provider.slug}/search`)}
      />

      <main>
        {/* OTT EXCLUSIVE HERO SHOWCASE */}
        {hasHeroBackdrop && (
          <HeroSlideshow
            featuredMovies={featuredList}
            watchlist={watchlist}
            onToggleWatchlist={toggleWatchlist}
            onPlay={handlePlayTitle}
          />
        )}

        {/* OTT PLATFORM DISCOVERY & CATEGORY BAR */}
        <section
          className="discovery-bar"
          id="ott-discovery"
          style={!hasHeroBackdrop ? { marginTop: "96px" } : undefined}
        >
          <div style={{ flex: "1 1 100%" }}>
            <div className="ott-hub-header-meta">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigate("/")}
                style={{ padding: "8px 14px", fontSize: "13px" }}
              >
                <ArrowLeft size={15} />
                <span>Home</span>
              </button>

              <div className="ott-hub-badge-pill">
                <img src={getOttLogoUrl(provider)} alt={`${provider.name} logo`} />
                <span>{provider.name} Hub</span>
              </div>

              <form
                className="ott-hub-inline-search"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = inlineQuery.trim();
                  navigate(`/ott/${provider.slug}/search${q ? `?q=${encodeURIComponent(q)}` : ""}`);
                }}
              >
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder={`Search movies, series & anime on ${provider.name}...`}
                  aria-label={`Search ${provider.name} catalog`}
                />
              </form>

              <button
                type="button"
                className="ott-hub-search-cta"
                onClick={() =>
                  navigate(
                    `/ott/${provider.slug}/search${inlineQuery.trim() ? `?q=${encodeURIComponent(inlineQuery.trim())}` : ""}`
                  )
                }
              >
                <Search size={15} />
                <span>Open {provider.name} Search</span>
              </button>
            </div>

            <span className="section-eyebrow">
              <Sparkles size={12} />
              STREAMING EXCLUSIVELY ON {provider.name.toUpperCase()}
            </span>

            <h2>
              {inlineQuery.trim()
                ? `${provider.name} Matches for "${inlineQuery.trim()}"`
                : isFilteredView
                ? `${provider.name} · ${OTT_CATEGORIES.find((c) => c.id === activeCategory)?.label || "Catalog"}${activeGenre !== "All" ? ` · ${activeGenre}` : ""}`
                : `Browse ${provider.name} Movies, Series & Anime`}
            </h2>
          </div>

          {/* Category Selection + Genre Filter + Sort */}
          <div className="browse-control-stack">
            <div className="ott-hub-category-pills" role="tablist" aria-label={`${provider.name} categories`}>
              {OTT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={activeCategory === cat.id ? "active" : ""}
                  aria-pressed={activeCategory === cat.id}
                  onClick={() => setFilterParam("category", cat.id, "all")}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="genre-filters" aria-label={`Filter ${provider.name} by genre`}>
              {OTT_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  className={activeGenre === genre ? "active" : ""}
                  aria-pressed={activeGenre === genre}
                  onClick={() => setFilterParam("genre", genre, "All")}
                >
                  {genre}
                </button>
              ))}
            </div>

            <div className="browse-filter-controls">
              <label className="browse-select">
                <span>Sort</span>
                <select
                  value={activeSort}
                  onChange={(e) => setFilterParam("sort", e.target.value, "popular")}
                >
                  <option value="popular">Most Popular</option>
                  <option value="top_rated">Top Rated</option>
                  <option value="newest">Newest Releases</option>
                </select>
              </label>

              {isFilteredView && (
                <button
                  type="button"
                  className="browse-clear-button"
                  onClick={() => setSearchParams({}, { replace: true })}
                >
                  Reset Categories
                </button>
              )}
            </div>

            <div className="ott-switcher-rail" aria-label="Switch streaming platform">
              {OTT_PROVIDERS.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  className={`ott-switcher-chip ${item.slug === provider.slug ? "active" : ""}`}
                  onClick={() => navigate(`/ott/${item.slug}`)}
                >
                  <img src={getOttLogoUrl(item)} alt="" aria-hidden="true" />
                  <span>{item.shortName}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CATALOGUE CONTENT */}
        <div className="catalogue">
          {loading ? (
            <div className="search-loading-state" style={{ textAlign: "center", padding: "80px 20px" }}>
              <Loader2 size={36} className="cv-spin-loader" style={{ margin: "0 auto 14px", color: "#ffffff" }} />
              <p style={{ color: "rgba(255,255,255,0.72)", fontSize: "15px" }}>
                Loading {provider.name} Movies, Web Series &amp; Anime...
              </p>
            </div>
          ) : error ? (
            <div className="empty-state">
              <h3>Could not load {provider.name}</h3>
              <p>{error}</p>
              <button type="button" className="btn-primary" onClick={() => navigate("/")}>
                Return Home
              </button>
            </div>
          ) : inlineQuery.trim() ? (
            <div className="search-grid-wrapper">
              <div className="search-grid-header">
                <div>
                  <h3 className="search-grid-title">
                    {provider.name} Catalog Matches ({inlineFilteredCatalog.length})
                  </h3>
                  <p className="search-grid-subtitle">
                    Quick filter on loaded {provider.name} titles — press Enter for full {provider.name} TMDB search.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() =>
                    navigate(`/ott/${provider.slug}/search?q=${encodeURIComponent(inlineQuery.trim())}`)
                  }
                >
                  Full {provider.name} Search
                </button>
              </div>
              {inlineFilteredCatalog.length > 0 ? (
                <div className="search-results-grid">
                  {inlineFilteredCatalog.map((item, idx) => (
                    <MovieCard
                      key={`${item.mediaType || (item.isTV ? "tv" : "movie")}-${item.id}-${idx}`}
                      movie={item}
                      onSelect={handleSelectTitle}
                      onPlay={handlePlayTitle}
                      isSaved={isSaved(item.id)}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <Search size={28} />
                  <div>
                    <h3>No loaded {provider.name} card matched "{inlineQuery.trim()}"</h3>
                    <p>Search the full {provider.name} TMDB catalog instead.</p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      navigate(`/ott/${provider.slug}/search?q=${encodeURIComponent(inlineQuery.trim())}`)
                    }
                  >
                    Search All {provider.name} Titles
                  </button>
                </div>
              )}
            </div>
          ) : isFilteredView ? (
            <div className="search-grid-wrapper">
              <div className="search-grid-header">
                <div>
                  <h3 className="search-grid-title">
                    {provider.name} · {OTT_CATEGORIES.find((c) => c.id === activeCategory)?.label}
                    {activeGenre !== "All" ? ` · ${activeGenre}` : ""}
                  </h3>
                  <p className="search-grid-subtitle">
                    {filtering
                      ? `Fetching ${provider.name} titles...`
                      : `${filteredTitles.length} titles streaming on ${provider.name}`}
                  </p>
                </div>
              </div>

              {filtering ? (
                <div className="search-loading-state" style={{ textAlign: "center", padding: "60px 20px" }}>
                  <Loader2 size={32} className="cv-spin-loader" style={{ margin: "0 auto 12px", color: "#ffffff" }} />
                </div>
              ) : filteredTitles.length > 0 ? (
                <div className="search-results-grid">
                  {filteredTitles.map((item, idx) => (
                    <MovieCard
                      key={`${item.mediaType || (item.isTV ? "tv" : "movie")}-${item.id}-${idx}`}
                      movie={item}
                      onSelect={handleSelectTitle}
                      onPlay={handlePlayTitle}
                      isSaved={isSaved(item.id)}
                      onToggleWatchlist={toggleWatchlist}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <Search size={28} />
                  <div>
                    <h3>No {activeGenre !== "All" ? `${activeGenre} ` : ""}titles found in this category</h3>
                    <p>Try another genre or switch back to All Titles on {provider.name}.</p>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setSearchParams({}, { replace: true })}
                  >
                    Show All {provider.name} Titles
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {(catalog?.categories || []).map((category, idx) => (
                <MovieRow
                  key={category.id}
                  id={category.id}
                  title={category.title}
                  subtitle={category.subtitle}
                  isTop10={category.isTop10}
                  prioritize={idx < 2}
                  movies={category.movies}
                  onSelect={handleSelectTitle}
                  onPlay={handlePlayTitle}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  showCount={!category.isTop10}
                />
              ))}
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default OttPage;
