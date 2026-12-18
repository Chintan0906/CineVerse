import { memo, useRef, useState } from "react";
import {
  Play,
  Plus,
  Check,
  Star,
  Clock3,
  Film,
  X,
  RotateCcw,
  EyeOff,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { prefetchMediaDetails } from "../../services/movieService";
import { openListPicker } from "../common/WatchlistPickerModal";

function getCardPosterUrl(poster) {
  if (!poster || typeof poster !== "string") return "";
  if (poster.includes("image.tmdb.org/t/p/w500/")) {
    return poster.replace("/t/p/w500/", "/t/p/w342/");
  }
  return poster;
}

function MovieCard({
  movie,
  onSelect,
  onPlay,
  isSaved = false,
  onToggleWatchlist,
  rank,
  prioritizeImage = false,
  isContinueWatching = false,
  isHistoryRow = false,
  onRemoveFromContinueWatching,
  onRemoveFromList,
  onStartOver,
  onSkip,
}) {
  const [imageError, setImageError] = useState(false);
  const prefetchTimerRef = useRef(null);
  const { showToast } = useToast();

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
  const durationSeconds = Number(movie.durationSeconds) || 0;
  const progressPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        Number(movie.progressPercent) ||
          (durationSeconds > 0 ? (resumeSeconds / durationSeconds) * 100 : 0)
      )
    )
  );
  const isCompleted = Boolean(movie.completed || progressPct >= 95);
  const hasResumePoint = !isCompleted && (resumeSeconds >= 15 || progressPct > 0);
  const hasEpisodeProgress = Boolean(
    isTv && (movie.watchedAt || isContinueWatching || isHistoryRow || (movie.season && movie.episode && (progressPct > 0 || isCompleted)))
  );
  const episodeCode = `S${movie.season || 1}:E${movie.episode || 1}`;
  const hasHistoryActions = Boolean(movie.watchedAt || progressPct > 0 || isCompleted || resumeSeconds >= 15);
  const resumeHours = Math.floor(resumeSeconds / 3600);
  const resumeMinutes = Math.floor((resumeSeconds % 3600) / 60);
  const resumeRemainder = Math.floor(resumeSeconds % 60);
  const resumeTimestamp = resumeHours > 0
    ? `${resumeHours}:${String(resumeMinutes).padStart(2, "0")}:${String(resumeRemainder).padStart(2, "0")}`
    : `${resumeMinutes}:${String(resumeRemainder).padStart(2, "0")}`;

  const handleCardClick = () => {
    // Start the detail request before routing so the details page can reuse
    // the in-flight request instead of showing catalogue fallbacks first.
    prefetchMediaDetails(movie);
    if (onSelect) {
      onSelect(movie);
    }
  };

  const handleWatchlistClick = (event) => {
    event.stopPropagation();
    const idStr = String(movie?.tmdbId || movie?.id || "");
    if (/^\d+$/.test(idStr)) {
      openListPicker(movie);
      return;
    }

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
        {/* Movie Poster */}
        <div className="movie-poster">
          {!imageError && movie.poster ? (
            <img
              src={getCardPosterUrl(movie.poster)}
              alt={`${movie.title} poster`}
              loading={prioritizeImage ? "eager" : "lazy"}
              decoding="async"
              fetchPriority={prioritizeImage ? "high" : "auto"}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="poster-fallback">
              <Film size={28} className="fallback-icon" />
              <span className="fallback-title">{movie.title}</span>
            </div>
          )}

          {/* Top Badges - Completed / Episode Progress / Priority Badge */}
          <div className="movie-card-badges">
            {isCompleted ? (
              <>
                <span className="movie-badge completed-badge">
                  <Check size={11} strokeWidth={3} aria-hidden="true" />
                  Completed
                </span>
                {hasEpisodeProgress && (
                  <span className="movie-badge episode-badge">
                    {episodeCode}
                  </span>
                )}
              </>
            ) : rank ? (
              <span className="movie-badge top10-badge">
                TOP 10
              </span>
            ) : hasEpisodeProgress ? (
              <span className="movie-badge episode-badge">
                {episodeCode}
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

          {progressPct > 0 && !isCompleted && (
            <>
              <span
                className="movie-progress-percent-badge"
                aria-label={`${progressPct}% watched`}
              >
                {progressPct}%
              </span>
              <div
                className="movie-progress-track"
                role="progressbar"
                aria-label={`${progressPct}% watched`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
              >
                <span style={{ width: `${progressPct}%` }} />
              </div>
            </>
          )}

          {/* Remove from Continue Watching / Folder */}
          {(onRemoveFromContinueWatching || onRemoveFromList) && (
            <button
              type="button"
              className="continue-remove-button"
              onClick={(event) => {
                event.stopPropagation();
                if (onRemoveFromList) onRemoveFromList(movie);
                else onRemoveFromContinueWatching?.(movie);
              }}
              aria-label={
                onRemoveFromList
                  ? `Remove ${movie.title} from this list`
                  : `Remove ${movie.title} from Continue Watching`
              }
              title={onRemoveFromList ? "Remove from this list" : "Remove from Continue Watching"}
            >
              <X size={15} strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}

          {/* Watchlist / Lists Button */}
          <button
            type="button"
            className={`watchlist-button ${
              isSaved ? "saved" : ""
            }`}
            onClick={handleWatchlistClick}
            aria-label={
              isSaved
                ? `Manage lists for ${movie.title}`
                : `Save ${movie.title} to a list`
            }
            title={isSaved ? "Saved in lists (click to manage)" : "Save to a list or folder"}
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
                    prefetchMediaDetails(movie);
                    if (onPlay) onPlay(movie);
                    else handleCardClick();
                  }}
                  aria-label={
                    hasResumePoint
                      ? `Resume ${movie.title}${progressPct > 0 ? ` (${progressPct}%)` : ""}`
                      : `Play ${movie.title}`
                  }
                  title={
                    hasResumePoint
                      ? `Resume${progressPct > 0 ? ` (${progressPct}%)` : ""}${resumeSeconds >= 15 ? ` · ${resumeTimestamp}` : ""}`
                      : "Play"
                  }
                >
                  <Play size={18} fill="currentColor" />
                  {hasResumePoint && (
                    <span>
                      {progressPct > 0 ? `Resume ${progressPct}%` : `Resume ${resumeTimestamp}`}
                    </span>
                  )}
                </button>

                {onStartOver && hasHistoryActions && (
                  <button
                    type="button"
                    className="card-restart-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      prefetchMediaDetails(movie);
                      onStartOver(movie);
                    }}
                    aria-label={`Start ${movie.title} over`}
                    title="Start over"
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                  </button>
                )}

                {onSkip && (
                  <button
                    type="button"
                    className="card-skip-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSkip(movie);
                    }}
                    aria-label={`Not interested in ${movie.title}`}
                    title="Skip — Not interested"
                  >
                    <EyeOff size={14} aria-hidden="true" />
                  </button>
                )}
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
            {hasEpisodeProgress ? (
              <>
                <span className="movie-episode-indicator" style={{ color: "#ffffff", fontWeight: 600 }}>
                  {episodeCode}
                </span>
                {isCompleted ? (
                  <>
                    <span className="meta-separator">•</span>
                    <span className="movie-completed-text">Completed</span>
                  </>
                ) : progressPct > 0 ? (
                  <>
                    <span className="meta-separator">•</span>
                    <span className="movie-resume-pct-text">{progressPct}%</span>
                  </>
                ) : null}
              </>
            ) : (
              <>
                {movie.year && (
                  <span>{movie.year}</span>
                )}

                {isCompleted ? (
                  <>
                    {movie.year && <span className="meta-separator">•</span>}
                    <span className="movie-completed-text">Completed</span>
                  </>
                ) : progressPct > 0 ? (
                  <>
                    {movie.year && <span className="meta-separator">•</span>}
                    <span className="movie-resume-pct-text">{progressPct}%</span>
                  </>
                ) : movie.duration ? (
                  <>
                    <span className="meta-separator">•</span>
                    <span className="movie-duration">
                      <Clock3 size={12} />
                      {movie.duration}
                    </span>
                  </>
                ) : null}
              </>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}

export default memo(MovieCard);
