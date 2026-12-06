import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import MovieCard from "./MovieCard";

function MovieRow({
  title,
  movies = [],
  onSelect,
  onPlay,
  watchlist = [],
  onToggleWatchlist,
  id,
  subtitle,
  showCount = false,
  isTop10 = false,
  prioritize = false,
}) {
  const sectionRef = useRef(null);
  const rowRef = useRef(null);

  // Lightweight IntersectionObserver for focus scale & behind-card glow on scroll
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion || typeof IntersectionObserver === "undefined") {
      section.classList.add("is-in-focus");
      return undefined;
    }

    const focusObserver = new IntersectionObserver(
      (entries) => {
        const active = entries.some((e) => e.isIntersecting);
        section.classList.toggle("is-in-focus", active);
      },
      { rootMargin: "-14% 0px -14% 0px", threshold: 0.05 }
    );

    focusObserver.observe(section);
    return () => focusObserver.disconnect();
  }, [movies.length]);

  const scrollRow = (direction) => {
    if (!rowRef.current) return;
    const scrollAmount = Math.max(rowRef.current.clientWidth * 0.8, 320);
    rowRef.current.scrollBy({
      left: direction * scrollAmount,
      behavior: "smooth",
    });
  };

  const isMovieSaved = (movie) => {
    return watchlist.some(
      (savedId) => savedId === movie.id || savedId?.id === movie.id
    );
  };

  if (!movies.length) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      className={`movie-section ${isTop10 ? "movie-section-top10" : ""}`}
      id={id}
      aria-label={title}
    >
      {/* Lightweight single ambient glow behind cards when row is centered */}
      <div className="movie-row-scroll-glow" aria-hidden="true" />

      {/* Section Heading */}
      <div className="movie-section-header">
        <div className="movie-section-heading">
          <div>
            <h2 className="movie-section-title">{title}</h2>
            {subtitle && <p className="movie-section-subtitle">{subtitle}</p>}
          </div>

          {showCount && (
            <span className="movie-section-count">{movies.length} titles</span>
          )}
        </div>

        {/* Horizontal Scroll Controls */}
        <div className="movie-row-controls">
          <button
            type="button"
            className="movie-row-arrow"
            onClick={() => scrollRow(-1)}
            aria-label={`Scroll ${title} left`}
            title="Scroll left"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            type="button"
            className="movie-row-arrow"
            onClick={() => scrollRow(1)}
            aria-label={`Scroll ${title} right`}
            title="Scroll right"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Normal Static Horizontal Movie Collection */}
      <div
        className={`movie-row ${isTop10 ? "movie-row-top10" : ""}`}
        ref={rowRef}
        role="list"
        aria-label={`${title} movies`}
      >
        {movies.map((movie, index) => (
          <div
            className={`movie-row-item ${isTop10 ? "movie-row-item-top10" : ""}`}
            key={movie.id || index}
            role="listitem"
          >
            <MovieCard
              movie={movie}
              onSelect={onSelect}
              onPlay={onPlay}
              isSaved={isMovieSaved(movie)}
              onToggleWatchlist={onToggleWatchlist}
              rank={isTop10 ? index + 1 : undefined}
              prioritizeImage={(prioritize || isTop10) && index < 6}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export default MovieRow;
