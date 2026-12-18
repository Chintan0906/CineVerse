import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Film,
  Layers,
  Loader2,
  Play,
  Plus,
  Sparkles,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieCard from "../components/movie/MovieCard";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { CURATED_PLAYLISTS, getCuratedPlaylistBySlug } from "../data/curatedPlaylists";
import { getCuratedPlaylistItems } from "../services/movieService";

function PlaylistPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { watchlist, lists, toggleWatchlist, createList, addItemsToList } = useLibrary();

  const playlist = getCuratedPlaylistBySlug(slug);

  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setCategory("all");
    setSort("popular");
    setPage(1);
    setItems([]);
    setSavedSuccess(false);
  }, [slug]);

  useEffect(() => {
    if (!playlist) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    getCuratedPlaylistItems(playlist.slug, { category, sort, page: 1 })
      .then((res) => {
        if (active) {
          setItems(Array.isArray(res) ? res : []);
          setPage(1);
        }
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [playlist, category, sort]);

  const handleLoadMore = async () => {
    if (!playlist || loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const more = await getCuratedPlaylistItems(playlist.slug, {
        category,
        sort,
        page: nextPage,
      });
      if (Array.isArray(more) && more.length > 0) {
        setItems((prev) => {
          const seen = new Set(prev.map((i) => `${i.mediaType || "movie"}-${i.id}`));
          const unique = more.filter((m) => !seen.has(`${m.mediaType || "movie"}-${m.id}`));
          return [...prev, ...unique];
        });
        setPage(nextPage);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const savedSet = useMemo(
    () => new Set(watchlist.map((m) => String(m.tmdbId || m.id || ""))),
    [watchlist]
  );

  const handleSelectMovie = useCallback(
    (movie) => {
      const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
      navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
        state: {
          mediaType: isTv ? "tv" : "movie",
          isTV: isTv,
          title: movie.title,
          movie,
        },
      });
    },
    [navigate]
  );

  const handlePlayMovie = useCallback(
    (movie) => {
      const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
      navigate(
        `/movie/${movie.id}?play=true${isTv ? `&type=tv&season=${movie.season || 1}&episode=${movie.episode || 1}` : ""}`,
        {
          state: {
            mediaType: isTv ? "tv" : "movie",
            isTV: isTv,
            movie,
          },
        }
      );
    },
    [navigate]
  );

  const handleSaveAsMyList = () => {
    if (!playlist || items.length === 0) return;
    const existing = lists.find(
      (l) =>
        l.id === playlist.slug ||
        l.name.toLowerCase() === playlist.name.toLowerCase() ||
        l.name.toLowerCase() === playlist.shortName.toLowerCase()
    );

    if (existing) {
      addItemsToList(existing.id, items);
      setSavedSuccess(true);
      showToast(`Added ${items.length} titles to your "${existing.name}" folder`, {
        type: "success",
      });
    } else {
      const created = createList({
        name: playlist.name,
        description: playlist.tagline,
        accent: playlist.accent,
      });
      if (created) {
        addItemsToList(created.id, items);
        setSavedSuccess(true);
        showToast(`Saved "${playlist.name}" (${items.length} titles) to your lists`, {
          type: "success",
        });
      }
    }
  };

  if (!playlist) {
    return (
      <div className="app-shell">
        <Navbar onHome={() => navigate("/")} onSearch={() => navigate("/search")} />
        <main className="main playlist-page-main">
          <div className="empty-state" style={{ marginTop: "80px" }}>
            <Film size={36} />
            <div>
              <h3>Playlist not found</h3>
              <p>Browse our curated playlists on the home page or inside My Watchlist.</p>
            </div>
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
    <div className="app-shell">
      <Navbar
        onHome={() => navigate("/")}
        onDiscover={() => navigate("/#discovery")}
        onTrending={() => navigate("/#trending-now")}
        onSearch={() => navigate("/search")}
        onWatchlist={() => navigate("/?tab=Watchlist")}
        onHistory={() => navigate("/?tab=History")}
      />

      <main className="main playlist-page-main">
        <div
          className="playlist-hero-banner"
          style={{ "--playlist-accent": playlist.accent }}
        >
          <div className="playlist-hero-top">
            <button
              type="button"
              className="btn-secondary playlist-back-btn"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>

            <span className="playlist-hero-cat-pill">
              <Sparkles size={12} />
              {playlist.category} Playlist
            </span>
          </div>

          <div className="playlist-hero-body">
            <div className="curated-playlist-badge large" aria-hidden="true">
              <span>{playlist.badge}</span>
            </div>
            <div>
              <h1>{playlist.name}</h1>
              <p className="playlist-hero-tagline">{playlist.description}</p>
            </div>
          </div>

          <div className="playlist-hero-actions">
            {items.length > 0 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => handlePlayMovie(items[0])}
              >
                <Play size={16} fill="currentColor" />
                <span>Play Top Pick</span>
              </button>
            )}

            <button
              type="button"
              className="btn-secondary"
              onClick={handleSaveAsMyList}
              disabled={loading || items.length === 0}
            >
              {savedSuccess ? <Check size={16} /> : <Plus size={16} />}
              <span>{savedSuccess ? "Saved to My Lists" : "Save Playlist to My Lists"}</span>
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate("/?tab=Watchlist")}
            >
              <Bookmark size={15} />
              <span>Open My Folders</span>
            </button>
          </div>
        </div>

        {/* FILTERS & SORT BAR */}
        <div className="playlist-controls-bar">
          <div className="genre-filters" role="tablist" aria-label="Playlist media type filter">
            {[
              { id: "all", label: "All Titles" },
              { id: "movies", label: "Movies" },
              { id: "series", label: "Web Series" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={category === opt.id}
                className={category === opt.id ? "active" : ""}
                onClick={() => setCategory(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="browse-filter-controls">
            <label className="browse-select">
              <span>Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="popular">Most Popular</option>
                <option value="top_rated">Top Rated</option>
                <option value="newest">Newest</option>
              </select>
            </label>
          </div>
        </div>

        {/* PLAYLIST ITEMS GRID */}
        {loading ? (
          <div className="wl-loading-state">
            <Loader2 size={28} className="cv-spin-loader" />
            <span>Loading {playlist.name}...</span>
          </div>
        ) : items.length > 0 ? (
          <>
            <div className="wl-items-grid">
              {items.map((movie, idx) => {
                const idStr = String(movie.tmdbId || movie.id || "");
                return (
                  <MovieCard
                    key={`${playlist.slug}-${movie.mediaType || "movie"}-${idStr}`}
                    movie={movie}
                    prioritizeImage={idx < 14}
                    onSelect={handleSelectMovie}
                    onPlay={handlePlayMovie}
                    isSaved={savedSet.has(idStr)}
                    onToggleWatchlist={toggleWatchlist}
                  />
                );
              })}
            </div>

            {page < 3 && (
              <div className="playlist-load-more-wrap">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? <Loader2 size={15} className="cv-spin-loader" /> : <Plus size={15} />}
                  <span>{loadingMore ? "Loading more..." : "Load More Titles"}</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <Film size={32} />
            <div>
              <h3>No titles found for this filter</h3>
              <p>Try switching back to All Titles or changing the sort order.</p>
            </div>
          </div>
        )}

        {/* SWITCH TO OTHER CURATED PLAYLISTS */}
        <section className="wl-curated-block" aria-label="More curated playlists">
          <div className="movie-section-header">
            <div className="movie-section-heading">
              <div>
                <h2 className="movie-section-title">
                  <Layers size={18} style={{ marginRight: "8px", verticalAlign: "-3px" }} />
                  More Curated Playlists
                </h2>
                <p className="movie-section-subtitle">
                  Jump directly to another collection
                </p>
              </div>
            </div>
          </div>

          <div className="curated-playlists-grid">
            {CURATED_PLAYLISTS.filter((p) => p.slug !== playlist.slug).map((pl) => (
              <button
                key={pl.slug}
                type="button"
                className="curated-playlist-card"
                style={{ "--playlist-accent": pl.accent }}
                onClick={() => navigate(`/playlist/${pl.slug}`)}
              >
                <div className="curated-playlist-badge" aria-hidden="true">
                  <span>{pl.badge}</span>
                </div>
                <div className="curated-playlist-meta">
                  <div className="curated-playlist-title-row">
                    <span className="curated-playlist-name">{pl.name}</span>
                    <span className="curated-playlist-cat">{pl.category}</span>
                  </div>
                  <span className="curated-playlist-tagline">{pl.tagline}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default PlaylistPage;
