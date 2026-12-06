import { useCallback, useEffect, useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { waapi } from "animejs";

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
  const trackRef = useRef(null);
  const loopAnimRef = useRef(null);
  const isPausedByUserRef = useRef(false);
  const isInViewRef = useRef(false);

  // Up to 20 cards per row, duplicated once for a seamless infinite loop
  const loopCards = useMemo(() => (movies || []).slice(0, 20), [movies]);
  const shouldAutoLoop = loopCards.length >= 4;
  const renderedCards = useMemo(
    () => (shouldAutoLoop ? [...loopCards, ...loopCards] : loopCards),
    [loopCards, shouldAutoLoop]
  );

  // Zero-render DOM class toggle when row is in the viewport focal band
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
  }, [loopCards.length]);

  // Anime.js WAAPI compositor-thread horizontal loop (off the main JS thread)
  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track || !shouldAutoLoop) return undefined;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) return undefined;

    let anim = null;
    let initRaf = 0;

    const syncPlayState = () => {
      if (!anim) return;
      if (isInViewRef.current && !isPausedByUserRef.current) {
        anim.play();
      } else {
        anim.pause();
      }
    };

    const startLoop = () => {
      if (anim) {
        anim.revert();
        anim = null;
        loopAnimRef.current = null;
      }
      const halfWidth = track.scrollWidth / 2;
      if (!halfWidth || halfWidth < 120) return;

      const speed = isTop10 ? 34 : 40;
      const durationMs = Math.max(18000, Math.round((halfWidth / speed) * 1000));

      anim = waapi.animate(track, {
        translateX: ["0px", `${-halfWidth}px`],
        duration: durationMs,
        ease: "linear",
        loop: true,
        autoplay: false,
      });

      loopAnimRef.current = anim;
      syncPlayState();
    };

    initRaf = window.requestAnimationFrame(startLoop);

    const resizeObs =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            startLoop();
          })
        : null;
    resizeObs?.observe(track);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              isInViewRef.current = visible;
              syncPlayState();
            },
            { rootMargin: "160px 0px 160px 0px", threshold: 0.01 }
          )
        : null;

    if (io) {
      io.observe(section);
    } else {
      isInViewRef.current = true;
      syncPlayState();
    }

    return () => {
      if (initRaf) window.cancelAnimationFrame(initRaf);
      resizeObs?.disconnect();
      io?.disconnect();
      anim?.revert();
      loopAnimRef.current = null;
    };
  }, [shouldAutoLoop, loopCards, isTop10]);

  const handleCardHoverChange = useCallback((hovering) => {
    isPausedByUserRef.current = hovering;
    const anim = loopAnimRef.current;
    if (!anim) return;
    if (hovering) {
      anim.pause();
    } else if (isInViewRef.current) {
      anim.play();
    }
  }, []);

  const scrollRow = (direction) => {
    const anim = loopAnimRef.current;
    if (anim && shouldAutoLoop && anim.duration > 0) {
      const stepMs = Math.min(4800, anim.duration * 0.14);
      const nextTime =
        (((anim.currentTime + direction * stepMs) % anim.duration) + anim.duration) %
        anim.duration;
      anim.seek(nextTime);
      return;
    }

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

  if (!loopCards.length) {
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
            <span className="movie-section-count">{loopCards.length} titles</span>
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

      {/* Horizontal Movie Collection — pauses ONLY when cursor is directly on a poster */}
      <div
        className={`movie-row ${isTop10 ? "movie-row-top10" : ""} ${shouldAutoLoop ? "movie-row-autoloop" : ""}`}
        ref={rowRef}
        role="list"
        aria-label={`${title} movies`}
      >
        <div
          className={`movie-row-track ${shouldAutoLoop ? "is-looping" : ""}`}
          ref={trackRef}
        >
          {renderedCards.map((movie, index) => {
            const logicalIndex = index % loopCards.length;
            const isClone = index >= loopCards.length;
            return (
              <div
                className={`movie-row-item ${isTop10 ? "movie-row-item-top10" : ""}`}
                key={`${movie.id || logicalIndex}-${isClone ? "dup" : "orig"}-${index}`}
                role={isClone ? undefined : "listitem"}
                aria-hidden={isClone || undefined}
              >
                <MovieCard
                  movie={movie}
                  onSelect={onSelect}
                  onPlay={onPlay}
                  isSaved={isMovieSaved(movie)}
                  onToggleWatchlist={onToggleWatchlist}
                  rank={isTop10 ? logicalIndex + 1 : undefined}
                  prioritizeImage={(prioritize || isTop10) && !isClone && logicalIndex < 6}
                  onCardHoverChange={shouldAutoLoop ? handleCardHoverChange : undefined}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default MovieRow;
