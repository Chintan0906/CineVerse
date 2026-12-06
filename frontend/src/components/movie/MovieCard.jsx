import { memo, useRef, useState } from "react";
import {
  Play,
  Plus,
  Check,
  Star,
  Clock3,
  Film,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { prefetchMediaDetails } from "../../services/movieService";

function getCardPosterUrl(movie) {
  const raw = movie?.backdrop || movie?.still || movie?.poster || "";
  if (!raw || typeof raw !== "string") return "";
  if (raw.includes("image.tmdb.org/t/p/original/")) {
    return raw.replace("/t/p/original/", "/t/p/w500/");
  }
  if (raw.includes("image.tmdb.org/t/p/w1280/")) {
    return raw.replace("/t/p/w1280/", "/t/p/w500/");
  }
  if (raw.includes("image.tmdb.org/t/p/w780/")) {
    return raw.replace("/t/p/w780/", "/t/p/w500/");
  }
  return raw;
}

function getCardFallbackPosterUrl(movie) {
  const raw = movie?.poster || "";
  if (!raw || typeof raw !== "string") return "";
  if (raw.includes("image.tmdb.org/t/p/w500/")) {
    return raw.replace("/t/p/w500/", "/t/p/w342/");
  }
  return raw;
}

function MovieCard({
  movie,
  onSelect,
  onPlay,
  isSaved = false,
  onToggleWatchlist,
  rank,
  prioritizeImage = false,
  onCardHoverChange,
}) {
  const [imageStage, setImageStage] = useState(0); // 0: backdrop, 1: poster fallback, 2: text fallback
  const prefetchTimerRef = useRef(null);
  const { showToast } = useToast();

  const primarySrc = getCardPosterUrl(movie);
  const fallbackSrc = getCardFallbackPosterUrl(movie);
  const activeSrc = imageStage === 0 ? (primarySrc || fallbackSrc) : imageStage === 1 ? fallbackSrc : "";

  const schedulePrefetch = () => {
    if (!movie?.id && !movie?.tmdbId) return;
    if (prefetchTimerRef.current) clearTimeout(prefetchTimerRef.current);
    prefetchTimerRef.current = setTimeout(() => {
      prefetchMediaDetails(movie);
    }, 65);
  };

  const cancelPrefetch = () => {
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  if (!movie) return null;

  const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
  const resumeSeconds = Number(movie.currentTime) || 0;
  const hasResumePoint = resumeSeconds >= 15 && !movie.completed;
  const resumeHours = Math.floor(resumeSeconds / 3600);
  const resumeMinutes = Math.floor((resumeSeconds % 3600) / 60);
  const resumeRemainder = Math.floor(resumeSeconds % 60);
  const resumeTimestamp = resumeHours > 0
    ? `${resumeHours}:${String(resumeMinutes).padStart(2, "0")}:${String(resumeRemainder).padStart(2, "0")}`
    : `${resumeMinutes}:${String(resumeRemainder).padStart(2, "0")}`;

  const handleCardClick = () => {
    if (onSelect) {
      onSelect(movie);
    }
  };

  const handleWatchlistClick = (event) => {
    event.stopPropagation();

    if (onToggleWatchlist) {
      onToggleWatchlist(movie);
      showToast(
        isSaved
          ? `Removed "${movie.title}" from My List`
          : `Added "${movie.title}" to My List`,
        {
          type: isSaved ? "info" : "success",
          onUndo: () => onToggleWatchlist(movie),
        }
      );
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleCardClick();
    }
  };

  // Match score calculation
  const ratingNum = parseFloat(movie.rating) || 7.5;
  const matchPercent = Math.min(99, Math.max(85, Math.round(ratingNum * 8 + 24)));

  return (
    <div className={`movie-card-wrapper ${rank ? "top10-wrapper" : ""}`}>
      {/* Netflix Top 10 Giant Rank Number */}
      {rank && (
        <div className="netflix-rank-number" aria-label={`Rank ${rank}`}>
          {rank}
        </div>
      )}

      <article
        className={`movie-card ${rank ? "top10-card" : ""}`}
        onMouseEnter={schedulePrefetch}
        onMouseLeave={cancelPrefetch}
        onTouchStart={() => prefetchMediaDetails(movie)}
        onFocus={schedulePrefetch}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        aria-label={`View details for ${movie.title}`}
      >
        {/* Widescreen Rectangular Movie Backdrop Poster */}
        <div
          className="movie-poster"
          onMouseEnter={() => onCardHoverChange?.(true)}
          onMouseLeave={() => onCardHoverChange?.(false)}
        >
          {activeSrc ? (
            <img
              src={activeSrc}
              alt={`${movie.title} poster`}
              loading={prioritizeImage ? "eager" : "lazy"}
              decoding="async"
              fetchPriority={prioritizeImage ? "high" : "auto"}
              onError={() => {
                if (imageStage === 0 && fallbackSrc && fallbackSrc !== primarySrc) {
                  setImageStage(1);
                } else {
                  setImageStage(2);
                }
              }}
            />
          ) : (
            <div className="poster-fallback">
              <Film size={28} className="fallback-icon" />
              <span className="fallback-title">{movie.title}</span>
            </div>
          )}

          {/* Top Badges - Single Clean Priority Badge */}
          <div className="movie-card-badges">
            {rank ? (
              <span className="movie-badge top10-badge">
                TOP 10
              </span>
            ) : isTv && (movie.season || movie.episode) ? (
              <span className="movie-badge episode-badge">
                S{movie.season || 1} • E{movie.episode || 1}
              </span>
            ) : movie.isTV ? (
              <span className="movie-badge tv-badge">
                TV SERIES
              </span>
            ) : movie.trending ? (
              <span className="movie-badge trending-badge">
                TRENDING
              </span>
            ) : null}
          </div>

          {movie.progressPercent > 0 && !movie.completed && (
            <div
              className="movie-progress-track"
              role="progressbar"
              aria-label={`${movie.progressPercent}% watched`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, movie.progressPercent)}
            >
              <span style={{ width: `${Math.min(100, movie.progressPercent)}%` }} />
            </div>
          )}

          {/* Watchlist Button */}
          <button
            type="button"
            className={`watchlist-button ${
              isSaved ? "saved" : ""
            }`}
            onClick={handleWatchlistClick}
            aria-label={
              isSaved
                ? `Remove ${movie.title} from My List`
                : `Add ${movie.title} to My List`
            }
            title={isSaved ? "Remove from My List" : "Add to My List"}
          >
            {isSaved ? (
              <Check size={16} strokeWidth={2.5} />
            ) : (
              <Plus size={16} strokeWidth={2.5} />
            )}
          </button>

          {/* Hover Overlay */}
          <div className="card-overlay">
            <div className="card-overlay-content">
              <div className="overlay-top-row">
                <button
                  type="button"
                  className={`card-play-button ${hasResumePoint ? "resume" : ""}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (onPlay) onPlay(movie);
                    else handleCardClick();
                  }}
                  aria-label={hasResumePoint ? `Resume ${movie.title} from ${resumeTimestamp}` : `Play ${movie.title}`}
                  title={hasResumePoint ? `Resume from ${resumeTimestamp}` : "Play"}
                >
                  <Play size={18} fill="currentColor" />
                  {hasResumePoint && <span>Resume {resumeTimestamp}</span>}
                </button>

              </div>

              <h3 className="card-overlay-title">{movie.title}</h3>

              <div className="card-overlay-meta">
                <span className="match-score">{matchPercent}% Match</span>
                <span className="quality-pill">HD</span>
                {isTv && (movie.season || movie.episode) ? (
                  <span className="quality-pill" style={{ color: "#ffffff", borderColor: "rgba(255, 255, 255, 0.45)" }}>
                    S{movie.season || 1}:E{movie.episode || 1}
                  </span>
                ) : (
                  movie.year && <span>{movie.year}</span>
                )}
                {movie.rating && (
                  <span className="overlay-rating">
                    <Star size={12} fill="currentColor" aria-hidden="true" />
                    {movie.rating}
                  </span>
                )}
                {movie.duration && (
                  <span className="overlay-duration">
                    <Clock3 size={12} aria-hidden="true" />
                    {movie.duration}
                  </span>
                )}
              </div>

              {movie.genre && (
                <div className="card-overlay-genres">
                  <span>{movie.genre}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Movie Information Below Poster */}
        <div className="movie-card-info">
          <div className="movie-card-title-row">
            <h3 className="movie-card-title">
              {movie.title}
            </h3>

            {movie.rating && (
              <span className="movie-card-rating">
                <Star
                  size={12}
                  fill="currentColor"
                />
                {movie.rating}
              </span>
            )}
          </div>

          <div className="movie-card-meta">
            {isTv && (movie.season || movie.episode) ? (
              <span className="movie-episode-indicator" style={{ color: "#ffffff", fontWeight: 600 }}>
                Season {movie.season || 1} · Ep {movie.episode || 1}
              </span>
            ) : (
              <>
                {movie.year && (
                  <span>{movie.year}</span>
                )}

                {movie.duration && (
                  <>
                    <span className="meta-separator">•</span>
                    <span className="movie-duration">
                      <Clock3 size={12} />
                      {movie.duration}
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}

export default memo(MovieCard);
