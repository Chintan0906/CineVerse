import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Film,
  LayoutGrid,
  ListTree,
  MapPin,
  Sparkles,
  Tv,
  User,
  UserCheck,
  UserPlus,
} from "lucide-react";

import MovieCard from "../components/movie/MovieCard";
import Footer from "../components/layout/Footer";
import {
  DEFAULT_AVATAR,
  getActorById,
  getCachedActorById,
} from "../services/movieService";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { useHeroScrollBackdrop } from "../hooks/useHeroScrollBackdrop";
import { buildSeenIdSet } from "../components/social/socialUtils";
import "../styles/feature-social.css";

/** Release year for timeline grouping; prefers a raw date field when the credit carries one. */
function creditYear(credit) {
  const raw = credit?.releaseDate || credit?.release_date || credit?.firstAirDate || credit?.first_air_date || "";
  const fromRaw = String(raw).slice(0, 4);
  if (/^\d{4}$/.test(fromRaw)) return fromRaw;
  const year = String(credit?.year || "").slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "";
}

function calculateAge(birthday, deathday) {
  if (!birthday) return null;
  const birth = new Date(birthday);
  if (Number.isNaN(birth.getTime())) return null;
  const end = deathday ? new Date(deathday) : new Date();
  let age = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

function ActorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const pageRef = useRef(null);

  const { watchlist, followedActors, toggleWatchlist, toggleFollowActor, watchLog, history, ratings } = useLibrary();
  const [creditView, setCreditView] = useState("grid");
  const seenIds = useMemo(() => buildSeenIdSet({ watchLog, history, ratings }), [watchLog, history, ratings]);
  const { showToast } = useToast();

  const preloaded = location.state?.actor || null;
  const initialCached = getCachedActorById(id);
  const [actor, setActor] = useState(() => {
    if (initialCached) return initialCached;
    if (preloaded) {
      return {
        id: preloaded.id || id,
        name: preloaded.name || "",
        profile: preloaded.profile || DEFAULT_AVATAR,
        knownForDepartment: preloaded.department || "Acting",
        biography: "",
        credits: [],
      };
    }
    return null;
  });
  const [loading, setLoading] = useState(() => !initialCached);
  const [creditFilter, setCreditFilter] = useState("all");
  const [bioExpanded, setBioExpanded] = useState(false);

  const isFollowing = useMemo(
    () => (followedActors || []).some((a) => String(a.id) === String(actor?.id || id)),
    [followedActors, actor?.id, id]
  );

  const handleToggleFollow = () => {
    if (!actor?.name && !id) return;
    const target = {
      id: actor?.id || id,
      name: actor?.name || "Actor",
      profile: actor?.profile || DEFAULT_AVATAR,
      knownForDepartment: actor?.knownForDepartment || "Acting",
    };
    toggleFollowActor(target);
    showToast(
      isFollowing ? `Unfollowed ${target.name}` : `Following ${target.name}`,
      {
        type: isFollowing ? "info" : "success",
        onUndo: () => toggleFollowActor(target),
      }
    );
  };

  useEffect(() => {
    let active = true;
    window.scrollTo({ top: 0, behavior: "instant" });
    setBioExpanded(false);
    setCreditFilter("all");

    const cached = getCachedActorById(id);
    if (cached) {
      setActor(cached);
      setLoading(false);
      document.title = `${cached.name} | CineVerse`;
      return () => {
        active = false;
        document.title = "CineVerse | Beyond Entertainment";
      };
    }

    setLoading(true);
    getActorById(id)
      .then((data) => {
        if (!active) return;
        if (data) {
          setActor(data);
          document.title = `${data.name} | CineVerse`;
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [id]);

  useHeroScrollBackdrop(pageRef, Boolean(actor?.id), {
    backdropSelector: ".details-fixed-backdrop",
    heroSelector: ".actor-hero-section",
    hideOffscreen: false,
    baseVeil: 0.35,
    maxVeil: 0.55,
    distanceRatio: 0.55,
  });

  const handleGoBack = () => {
    if (location.key !== "default") {
      navigate(-1);
    } else if (location.state?.from) {
      navigate(location.state.from);
    } else {
      navigate("/");
    }
  };

  const credits = actor?.credits || [];
  const movieCount = useMemo(
    () => credits.filter((c) => !(c.mediaType === "tv" || c.isTV)).length,
    [credits]
  );
  const tvCount = useMemo(
    () => credits.filter((c) => Boolean(c.mediaType === "tv" || c.isTV)).length,
    [credits]
  );

  const filteredCredits = useMemo(() => {
    if (creditFilter === "movie") {
      return credits.filter((c) => !(c.mediaType === "tv" || c.isTV));
    }
    if (creditFilter === "tv") {
      return credits.filter((c) => Boolean(c.mediaType === "tv" || c.isTV));
    }
    return credits;
  }, [credits, creditFilter]);

  const seenCount = useMemo(
    () => filteredCredits.filter((c) => seenIds.has(String(c.id))).length,
    [filteredCredits, seenIds]
  );

  const timelineGroups = useMemo(() => {
    const groups = new Map();
    for (const credit of filteredCredits) {
      const year = creditYear(credit);
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(credit);
    }
    return [...groups.entries()].sort(([a], [b]) => {
      if (!a) return 1;
      if (!b) return -1;
      return Number(b) - Number(a);
    });
  }, [filteredCredits]);

  const handleSelectMovie = (movie) => {
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: {
        movie,
        mediaType: isTv ? "tv" : "movie",
        isTV: isTv,
        from: `/actor/${id}`,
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
          from: `/actor/${id}`,
        },
      }
    );
  };

  const handleToggleWatchlist = (movie) => {
    const alreadySaved = watchlist.some((s) => String(s.id || s.tmdbId) === String(movie.id));
    toggleWatchlist(movie);
    showToast(
      alreadySaved ? `Removed "${movie.title}" from My List` : `Added "${movie.title}" to My List`,
      { type: alreadySaved ? "info" : "success", onUndo: () => toggleWatchlist(movie) }
    );
  };

  const age = calculateAge(actor?.birthday, actor?.deathday);
  const bioText = actor?.biography?.trim() || "";
  const isLongBio = bioText.length > 380;
  const displayedBio = bioExpanded || !isLongBio ? bioText : `${bioText.slice(0, 380).trim()}...`;

  return (
    <div className="actor-page movie-details-page" ref={pageRef}>
      {/* Fixed Backdrop Canvas */}
      <div className="details-fixed-backdrop" aria-hidden="true">
        <div
          className="details-hero-bg"
          style={{
            backgroundImage: actor?.backdrop
              ? `url("${actor.backdrop}")`
              : actor?.profile && actor.profile !== DEFAULT_AVATAR
              ? `url("${actor.profile}")`
              : "none",
          }}
        />
        <div
          className="details-hero-bg-blur"
          style={{
            backgroundImage: actor?.backdrop
              ? `url("${actor.backdrop}")`
              : actor?.profile && actor.profile !== DEFAULT_AVATAR
              ? `url("${actor.profile}")`
              : "none",
          }}
        />
        <div className="details-hero-gradient-left" />
        <div className="details-hero-gradient-bottom" />
        <div className="details-hero-vignette" />
        <div className="details-scroll-veil" />
      </div>

      {/* Top Back Button */}
      <header className="details-header">
        <button
          type="button"
          className="btn-secondary back-btn details-home-back-btn"
          onClick={handleGoBack}
          aria-label="Go back"
          title="Go back"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
      </header>

      <main className="actor-page-main">
        {/* ACTOR HERO HEADER */}
        <section className="actor-hero-section">
          <div className="actor-portrait-frame glass-card">
            <img
              src={actor?.profile || DEFAULT_AVATAR}
              alt={actor?.name || "Actor"}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_AVATAR;
              }}
            />
          </div>

          <div className="actor-hero-info">
            <div className="badge-row">
              <span className="section-eyebrow">
                <Sparkles size={13} />
                {actor?.knownForDepartment ? `${actor.knownForDepartment.toUpperCase()} PROFILE` : "ACTOR PROFILE"}
              </span>
              <button
                type="button"
                className={`actor-follow-btn ${isFollowing ? "is-following" : ""}`}
                onClick={handleToggleFollow}
                aria-pressed={isFollowing}
              >
                {isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}
                <span>{isFollowing ? "Following" : "Follow"}</span>
              </button>
            </div>

            <h1 className="details-title actor-page-title">
              {actor?.name || (loading ? "Loading..." : "Actor Not Found")}
            </h1>

            <div className="details-meta-bar">
              {actor?.knownForDepartment && (
                <span className="meta-item">
                  <User size={14} />
                  {actor.knownForDepartment}
                </span>
              )}
              {actor?.birthday && (
                <span className="meta-item">
                  <Calendar size={14} />
                  {actor.birthday}
                  {age !== null && ` (${actor.deathday ? `Died age ${age}` : `Age ${age}`})`}
                </span>
              )}
              {actor?.placeOfBirth && (
                <span className="meta-item">
                  <MapPin size={14} />
                  {actor.placeOfBirth}
                </span>
              )}
            </div>

            {bioText ? (
              <div className="actor-bio-block">
                <p className="actor-bio-text">{displayedBio}</p>
                {isLongBio && (
                  <button
                    type="button"
                    className="btn-secondary actor-bio-toggle"
                    onClick={() => setBioExpanded((prev) => !prev)}
                  >
                    {bioExpanded ? "Show Less" : "Read More"}
                  </button>
                )}
              </div>
            ) : !loading ? (
              <p className="actor-bio-text muted">
                No biography is available for {actor?.name || "this actor"} yet. Explore their filmography below.
              </p>
            ) : null}
          </div>
        </section>

        {/* FILMOGRAPHY SECTION */}
        <section className="actor-credits-section">
          <div className="actor-credits-header">
            <div className="tv-episodes-heading-left">
              <h2 className="section-title">Movies &amp; TV Shows</h2>
              <span className="episodes-count-tag">
                {loading && credits.length === 0
                  ? "Loading filmography..."
                  : `${filteredCredits.length} ${filteredCredits.length === 1 ? "Title" : "Titles"}`}
              </span>
            </div>

            {credits.length > 0 && (
              <div className="actor-credit-filters" role="tablist" aria-label="Filter credits">
                <button
                  type="button"
                  role="tab"
                  aria-selected={creditFilter === "all"}
                  className={`cv-ep-range-pill ${creditFilter === "all" ? "active" : ""}`}
                  onClick={() => setCreditFilter("all")}
                >
                  All ({credits.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={creditFilter === "movie"}
                  className={`cv-ep-range-pill ${creditFilter === "movie" ? "active" : ""}`}
                  onClick={() => setCreditFilter("movie")}
                >
                  <Film size={12} /> Movies ({movieCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={creditFilter === "tv"}
                  className={`cv-ep-range-pill ${creditFilter === "tv" ? "active" : ""}`}
                  onClick={() => setCreditFilter("tv")}
                >
                  <Tv size={12} /> TV Shows ({tvCount})
                </button>
              </div>
            )}

            {credits.length > 0 && (
              <div className="actor-credit-filters cvs-view-toggle" role="group" aria-label="Credits layout">
                <button
                  type="button"
                  aria-pressed={creditView === "grid"}
                  className={`cv-ep-range-pill ${creditView === "grid" ? "active" : ""}`}
                  onClick={() => setCreditView("grid")}
                >
                  <LayoutGrid size={12} aria-hidden="true" /> Grid
                </button>
                <button
                  type="button"
                  aria-pressed={creditView === "timeline"}
                  className={`cv-ep-range-pill ${creditView === "timeline" ? "active" : ""}`}
                  onClick={() => setCreditView("timeline")}
                >
                  <ListTree size={12} aria-hidden="true" /> Timeline
                </button>
              </div>
            )}
          </div>

          {filteredCredits.length > 0 && (
            <div className="cvs-seen-summary">
              <span>
                You've seen <strong>{seenCount}</strong> of {filteredCredits.length}{" "}
                {filteredCredits.length === 1 ? "title" : "titles"}
              </span>
              <div
                className="cvf-progress"
                role="progressbar"
                aria-label="Titles seen"
                aria-valuemin={0}
                aria-valuemax={filteredCredits.length}
                aria-valuenow={seenCount}
              >
                <span style={{ width: `${(seenCount / filteredCredits.length) * 100}%` }} />
              </div>
            </div>
          )}

          {loading && credits.length === 0 ? (
            <div className="actor-credits-grid">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={`actor-skel-${idx}`} className="cv-skeleton-card skeleton-shimmer" />
              ))}
            </div>
          ) : filteredCredits.length > 0 && creditView === "timeline" ? (
            <ol className="cvs-timeline" aria-label="Credits by year">
              {timelineGroups.map(([year, items]) => (
                <li key={year || "unknown"} className="cvs-timeline-year">
                  <h3 className="cvs-timeline-marker">{year || "Year unknown"}</h3>
                  <ul className="cvs-timeline-items">
                    {items.map((item) => {
                      const isTv = Boolean(item.mediaType === "tv" || item.isTV);
                      const seen = seenIds.has(String(item.id));
                      return (
                        <li key={`${item.mediaType || "m"}-${item.id}`}>
                          <Link
                            to={`/movie/${item.id}${isTv ? "?type=tv" : ""}`}
                            state={{ movie: item, mediaType: isTv ? "tv" : "movie", isTV: isTv, from: `/actor/${id}` }}
                            className="cvs-timeline-row"
                          >
                            <img src={item.poster} alt="" loading="lazy" />
                            <span className="cvs-timeline-text">
                              <strong>{item.title}</strong>
                              <span className="cvf-poster-meta">
                                {isTv ? "TV" : "Movie"}
                                {item.character ? ` · ${item.character}` : ""}
                              </span>
                            </span>
                            {seen && (
                              <span className="cvf-badge cvf-badge-accent">
                                <CheckCircle2 size={12} aria-hidden="true" /> Seen
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          ) : filteredCredits.length > 0 ? (
            <div className="actor-credits-grid">
              {filteredCredits.map((item) => (
                <div key={`${item.mediaType || "m"}-${item.id}`} className="cvs-seen-wrap">
                  <MovieCard
                    movie={item}
                    onSelect={handleSelectMovie}
                    onPlay={handlePlayMovie}
                    isSaved={watchlist.some((s) => String(s.id || s.tmdbId) === String(item.id))}
                    onToggleWatchlist={handleToggleWatchlist}
                  />
                  {seenIds.has(String(item.id)) && (
                    <span className="cvf-badge cvf-badge-accent cvs-seen-badge">
                      <CheckCircle2 size={12} aria-hidden="true" /> Seen
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="actor-bio-text muted">No titles found in this category.</p>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default ActorPage;
