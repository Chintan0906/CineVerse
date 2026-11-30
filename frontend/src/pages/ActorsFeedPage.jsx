import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Sparkles,
  Film,
  Tv,
  Search,
  ExternalLink,
  X,
  Heart,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieCard from "../components/movie/MovieCard";
import {
  DEFAULT_AVATAR,
  getActorById,
  prefetchActorById,
} from "../services/movieService";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";

export default function ActorsFeedPage() {
  const navigate = useNavigate();
  const { watchlist, followedActors, toggleWatchlist, toggleFollowActor } = useLibrary();
  const { showToast } = useToast();

  const [selectedActorId, setSelectedActorId] = useState("all");
  const [mediaFilter, setMediaFilter] = useState("all");
  const [actorProfiles, setActorProfiles] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = "CineVerse | Actors You Like";
    window.scrollTo({ top: 0, behavior: "instant" });
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, []);

  useEffect(() => {
    if (!followedActors.length) {
      setActorProfiles({});
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);

    Promise.allSettled(
      followedActors.map(async (actor) => {
        const data = await getActorById(actor.id);
        return { id: String(actor.id), data };
      })
    )
      .then((results) => {
        if (!active) return;
        const map = {};
        for (const res of results) {
          if (res.status === "fulfilled" && res.value?.data) {
            map[res.value.id] = res.value.data;
          }
        }
        setActorProfiles(map);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [followedActors]);

  useEffect(() => {
    if (
      selectedActorId !== "all" &&
      !followedActors.some((a) => String(a.id) === String(selectedActorId))
    ) {
      setSelectedActorId("all");
    }
  }, [followedActors, selectedActorId]);

  const curatedMovies = useMemo(() => {
    const activeActors =
      selectedActorId === "all"
        ? followedActors
        : followedActors.filter((a) => String(a.id) === String(selectedActorId));

    const seen = new Set();
    const list = [];

    for (const actor of activeActors) {
      const profile = actorProfiles[String(actor.id)];
      const credits = Array.isArray(profile?.credits) ? profile.credits : [];
      for (const item of credits) {
        const isTv = Boolean(item.mediaType === "tv" || item.isTV);
        if (mediaFilter === "movie" && isTv) continue;
        if (mediaFilter === "tv" && !isTv) continue;

        const key = `${isTv ? "tv" : "movie"}_${item.id || item.tmdbId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push(item);
      }
    }

    return list.sort((a, b) => {
      const rA = parseFloat(a.rating) || 0;
      const rB = parseFloat(b.rating) || 0;
      const vA = Number(a.voteCount) || 0;
      const vB = Number(b.voteCount) || 0;
      return rB * 20 + vB * 0.01 - (rA * 20 + vA * 0.01);
    });
  }, [followedActors, actorProfiles, selectedActorId, mediaFilter]);

  const handleSelectMovie = (movie) => {
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: {
        movie,
        mediaType: isTv ? "tv" : "movie",
        isTV: isTv,
        from: "/following",
      },
    });
  };

  const handlePlayMovie = (movie) => {
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(
      `/movie/${movie.id}?play=true${isTv ? "&type=tv&season=1&episode=1" : ""}`,
      {
        state: {
          movie,
          mediaType: isTv ? "tv" : "movie",
          isTV: isTv,
          from: "/following",
        },
      }
    );
  };

  const handleToggleWatchlist = (movie) => {
    const alreadySaved = watchlist.some(
      (s) => String(s.id || s.tmdbId) === String(movie.id || movie.tmdbId)
    );
    toggleWatchlist(movie);
    showToast(
      alreadySaved ? `Removed "${movie.title}" from My List` : `Added "${movie.title}" to My List`,
      { type: alreadySaved ? "info" : "success", onUndo: () => toggleWatchlist(movie) }
    );
  };

  const handleUnfollow = (e, actor) => {
    e.stopPropagation();
    toggleFollowActor(actor);
    showToast(`Unfollowed ${actor.name}`, {
      type: "info",
      onUndo: () => toggleFollowActor(actor),
    });
  };

  return (
    <div className="app-shell actors-feed-page">
      <Navbar
        onHome={() => navigate("/")}
        onDiscover={() => navigate("/#discovery")}
        onTrending={() => navigate("/#trending-now")}
        onSearch={() => navigate("/search")}
        onWatchlist={() => navigate("/?tab=Watchlist")}
        onHistory={() => navigate("/?tab=History")}
      />

      <main className="actors-feed-main">
        <header className="actors-feed-hero">
          <span className="section-eyebrow">
            <Heart size={12} />
            CURATED BY YOUR FAVORITES
          </span>
          <h1 className="actors-feed-title">Actors You Like</h1>
          <p className="actors-feed-subtitle">
            {followedActors.length > 0
              ? `Showing ${curatedMovies.length} movies & series featuring your ${followedActors.length} followed ${followedActors.length === 1 ? "actor" : "actors"}.`
              : "Follow any actor from their profile page to build a personalized movie & series feed here."}
          </p>
        </header>

        {followedActors.length === 0 ? (
          <section className="actors-feed-empty">
            <div className="actors-feed-empty-icon">
              <Users size={34} />
            </div>
            <h2>No followed actors yet</h2>
            <p>
              Search for an actor or click any cast member on a movie page and tap{" "}
              <strong>Follow</strong> to see all their best movies and shows here.
            </p>
            <div className="actors-feed-empty-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate("/search")}
              >
                <Search size={16} />
                <span>Search Actors</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => navigate("/")}
              >
                <Sparkles size={16} />
                <span>Browse Movies</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* FOLLOWED ACTORS STRIP */}
            <section className="followed-actors-strip" aria-label="Followed actors">
              <button
                type="button"
                className={`followed-actor-chip all-chip ${selectedActorId === "all" ? "active" : ""}`}
                onClick={() => setSelectedActorId("all")}
              >
                <Users size={15} />
                <span>All Actors ({followedActors.length})</span>
              </button>

              {followedActors.map((actor) => {
                const isActive = String(selectedActorId) === String(actor.id);
                return (
                  <div
                    key={actor.id}
                    className={`followed-actor-chip ${isActive ? "active" : ""}`}
                    onMouseEnter={() => prefetchActorById(actor.id)}
                    onClick={() => setSelectedActorId(isActive ? "all" : String(actor.id))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedActorId(isActive ? "all" : String(actor.id));
                      }
                    }}
                  >
                    <img
                      src={actor.profile || DEFAULT_AVATAR}
                      alt={actor.name}
                      className="followed-actor-avatar"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_AVATAR;
                      }}
                    />
                    <span className="followed-actor-name">{actor.name}</span>
                    <button
                      type="button"
                      className="followed-actor-open"
                      title={`Open ${actor.name}'s profile`}
                      aria-label={`Open ${actor.name}'s profile`}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/actor/${actor.id}`, {
                          state: { actor, from: "/following" },
                        });
                      }}
                    >
                      <ExternalLink size={12} />
                    </button>
                    <button
                      type="button"
                      className="followed-actor-remove"
                      title={`Unfollow ${actor.name}`}
                      aria-label={`Unfollow ${actor.name}`}
                      onClick={(e) => handleUnfollow(e, actor)}
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </section>

            {/* MEDIA TYPE FILTER BAR */}
            <div className="actors-feed-toolbar">
              <div className="actor-credit-filters" role="tablist" aria-label="Filter feed by type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaFilter === "all"}
                  className={`cv-ep-range-pill ${mediaFilter === "all" ? "active" : ""}`}
                  onClick={() => setMediaFilter("all")}
                >
                  All Titles
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaFilter === "movie"}
                  className={`cv-ep-range-pill ${mediaFilter === "movie" ? "active" : ""}`}
                  onClick={() => setMediaFilter("movie")}
                >
                  <Film size={12} /> Movies
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaFilter === "tv"}
                  className={`cv-ep-range-pill ${mediaFilter === "tv" ? "active" : ""}`}
                  onClick={() => setMediaFilter("tv")}
                >
                  <Tv size={12} /> TV Shows
                </button>
              </div>
            </div>

            {/* CURATED MOVIES GRID */}
            {loading && curatedMovies.length === 0 ? (
              <div className="actor-credits-grid">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={`feed-skel-${idx}`} className="cv-skeleton-card skeleton-shimmer" />
                ))}
              </div>
            ) : curatedMovies.length > 0 ? (
              <section className="actor-credits-grid" aria-label="Curated movies from followed actors">
                {curatedMovies.map((item) => (
                  <MovieCard
                    key={`${item.mediaType || "m"}-${item.id}`}
                    movie={item}
                    onSelect={handleSelectMovie}
                    onPlay={handlePlayMovie}
                    isSaved={watchlist.some(
                      (s) => String(s.id || s.tmdbId) === String(item.id || item.tmdbId)
                    )}
                    onToggleWatchlist={handleToggleWatchlist}
                  />
                ))}
              </section>
            ) : (
              <p className="actor-bio-text muted">No titles found in this category.</p>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
