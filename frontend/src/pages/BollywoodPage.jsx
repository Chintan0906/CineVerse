import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Flame } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import HeroSlideshow from "../components/hero/HeroSlideshow";
import MovieRow from "../components/movie/MovieRow";
import MovieCard from "../components/movie/MovieCard";
import { getBollywoodCatalog } from "../services/movieService";
import { useLibrary } from "../hooks/useLibrary";
import { useHeroScrollBackdrop } from "../hooks/useHeroScrollBackdrop";
import "../components/hero/HeroSlideshow.css";

const BOLLYWOOD_FILTERS = [
  { id: "All", label: "All Bollywood" },
  { id: "Action", label: "Action & Masala" },
  { id: "Latest", label: "Latest Releases" },
  { id: "Romance", label: "Romance & Musicals" },
  { id: "Comedy", label: "Comedy & Family" },
  { id: "Thriller", label: "Thriller & Crime" },
  { id: "TopRated", label: "Top Rated" },
];

function BollywoodPage() {
  const navigate = useNavigate();
  const { watchlist, updateWatchlist } = useLibrary();
  const shellRef = useRef(null);

  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState(() => {
    try {
      return sessionStorage.getItem("cineverse_bollywood_filter_v1") || "All";
    } catch (_) {
      return "All";
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem("cineverse_bollywood_filter_v1", activeFilter);
    } catch (_) {}
  }, [activeFilter]);

  useEffect(() => {
    let active = true;
    document.title = "CineVerse | Bollywood Movies";
    window.scrollTo({ top: 0, behavior: "instant" });

    getBollywoodCatalog()
      .then((data) => {
        if (!active) return;
        setCatalog(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, []);

  const hasHeroBackdrop = Boolean(catalog?.featured?.length > 0);
  useHeroScrollBackdrop(shellRef, hasHeroBackdrop);

  const handleSelectMovie = (movie) => {
    if (!movie?.id) return;
    navigate(`/movie/${movie.id}?type=movie`, {
      state: {
        movie,
        mediaType: "movie",
        isTV: false,
        from: "/bollywood",
      },
    });
  };

  const handlePlay = (movie) => {
    if (!movie?.id) return;
    navigate(`/movie/${movie.id}?type=movie&play=1`, {
      state: {
        movie,
        mediaType: "movie",
        isTV: false,
        autoPlay: true,
        from: "/bollywood",
      },
    });
  };

  const filteredGridItems = useMemo(() => {
    if (!catalog || activeFilter === "All") return [];
    if (activeFilter === "Action") return catalog.action || [];
    if (activeFilter === "Latest") return catalog.latest || [];
    if (activeFilter === "Romance") return catalog.romance || [];
    if (activeFilter === "Comedy") return catalog.comedy || [];
    if (activeFilter === "Thriller") return catalog.thriller || [];
    if (activeFilter === "TopRated") return catalog.topRated || [];
    return [];
  }, [catalog, activeFilter]);

  const isSaved = (movie) =>
    watchlist.some((saved) => String(saved?.id ?? saved) === String(movie?.id));

  return (
    <div
      ref={shellRef}
      className={`app-shell ${hasHeroBackdrop ? "has-hero-backdrop" : ""}`}
    >
      <Navbar
        onHome={() => navigate("/")}
        onDiscover={() => navigate("/#discovery")}
        onTrending={() => navigate("/#trending-now")}
        onSearch={() => navigate("/search")}
        onWatchlist={() => navigate("/?tab=Watchlist")}
        onHistory={() => navigate("/?tab=History")}
      />

      <main>
        {hasHeroBackdrop && (
          <HeroSlideshow
            featuredMovies={catalog.featured}
            watchlist={watchlist}
            onToggleWatchlist={updateWatchlist}
            onPlay={handlePlay}
          />
        )}

        {/* BOLLYWOOD MOVIES HEADER & FILTER PILLS */}
        <section className="discovery-bar" id="bollywood-discovery">
          <div>
            <span className="section-eyebrow">
              <Flame size={12} />
              HINDI CINEMA &bull; MOVIES ONLY
            </span>
            <h2>
              {activeFilter === "All"
                ? "Explore Bollywood Movies"
                : BOLLYWOOD_FILTERS.find((f) => f.id === activeFilter)?.label || "Bollywood Movies"}
            </h2>
          </div>

          <div className="browse-control-stack">
            <div className="genre-filters" aria-label="Filter Bollywood movies by category">
              {BOLLYWOOD_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className={activeFilter === filter.id ? "active" : ""}
                  aria-pressed={activeFilter === filter.id}
                  onClick={() => setActiveFilter(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {loading && !catalog ? (
          <div className="cv-anime-skeleton" aria-busy="true" aria-label="Loading Bollywood Movies">
            <div className="hero-skeleton" style={{ minHeight: "72vh", padding: "120px 5% 60px" }}>
              <div className="hero-skeleton-shimmer hero-skeleton-badge" />
              <div className="hero-skeleton-shimmer hero-skeleton-title" />
              <div className="hero-skeleton-shimmer hero-skeleton-meta" />
              <div className="hero-skeleton-shimmer hero-skeleton-desc" />
              <div className="hero-skeleton-shimmer hero-skeleton-buttons" />
            </div>
            <div className="cv-skeleton-row">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={`bollywood-skel-${idx}`} className="cv-skeleton-card skeleton-shimmer" />
              ))}
            </div>
          </div>
        ) : activeFilter !== "All" ? (
          <section className="catalog-grid">
            {filteredGridItems.map((movie, idx) => (
              <MovieCard
                key={`${movie.id}-${idx}`}
                movie={movie}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                isSaved={isSaved(movie)}
                onToggleWatchlist={updateWatchlist}
              />
            ))}
          </section>
        ) : (
          <>
            {catalog?.popular?.length > 0 && (
              <MovieRow
                title="Top 10 Trending Bollywood"
                subtitle="Most popular Hindi feature films right now"
                movies={catalog.popular.slice(0, 10)}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
                isTop10={true}
                prioritize={true}
              />
            )}

            {catalog?.latest?.length > 0 && (
              <MovieRow
                title="Latest Bollywood Releases"
                subtitle="Newest Hindi movies in theatres and streaming"
                movies={catalog.latest}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}

            {catalog?.action?.length > 0 && (
              <MovieRow
                title="Action & Masala Blockbusters"
                subtitle="High-octane stunts, mass entertainers, and epic sagas"
                movies={catalog.action}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}

            {catalog?.romance?.length > 0 && (
              <MovieRow
                title="Romance & Musicals"
                subtitle="Iconic love stories and unforgettable soundtracks"
                movies={catalog.romance}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}

            {catalog?.comedy?.length > 0 && (
              <MovieRow
                title="Comedy & Family"
                subtitle="Laugh-out-loud hits and feel-good entertainers"
                movies={catalog.comedy}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}

            {catalog?.thriller?.length > 0 && (
              <MovieRow
                title="Thriller & Crime"
                subtitle="Gripping mysteries, heists, and edge-of-your-seat dramas"
                movies={catalog.thriller}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}

            {catalog?.topRated?.length > 0 && (
              <MovieRow
                title="Top Rated Bollywood Classics"
                subtitle="Highest-rated Hindi movies of all time"
                movies={catalog.topRated}
                onSelect={handleSelectMovie}
                onPlay={handlePlay}
                watchlist={watchlist}
                onToggleWatchlist={updateWatchlist}
              />
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default BollywoodPage;
