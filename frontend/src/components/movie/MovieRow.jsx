import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { animate, stagger } from "animejs";
import { useLenis } from "../../context/LenisContext";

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
  const [isUserPaused, setIsUserPaused] = useState(false);
  const lenis = useLenis();

  // Use up to 20 cards and repeat seamlessly for unlimited auto-scrolling
  const loopCards = useMemo(() => (movies || []).slice(0, 20), [movies]);
  const shouldAutoLoop = loopCards.length >= 4;
  const renderedCards = useMemo(
    () => (shouldAutoLoop ? [...loopCards, ...loopCards] : loopCards),
    [loopCards, shouldAutoLoop]
  );

  // Scroll-linked card scale + behind-card ambient light glow + Anime.js stagger entrance
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) {
      section.style.setProperty("--row-scroll-scale", "1");
      section.style.setProperty("--row-scroll-glow", "0.55");
      return undefined;
    }

    let rafId = 0;
    let hasEntered = false;

    const updateScrollGlow = () => {
      rafId = 0;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const rawProgress = (vh - rect.top) / (vh + Math.max(rect.height, 1));
      const p = Math.max(0, Math.min(1, rawProgress));
      // Bell curve peaking when row sits in the middle of the viewport
      const focus = Math.sin(p * Math.PI);
      const scale = 0.92 + focus * 0.13; // 0.92 at edges -> 1.05 centered
      const glow = Math.pow(focus, 0.9);

      section.style.setProperty("--row-scroll-scale", scale.toFixed(4));
      section.style.setProperty("--row-scroll-glow", glow.toFixed(3));
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollGlow);
      }
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (!hasEntered && entries.some((e) => e.isIntersecting)) {
                hasEntered = true;
                const visibleCards = trackRef.current?.querySelectorAll(".movie-row-item");
                if (visibleCards && visibleCards.length > 0) {
                  const firstBatch = Array.from(visibleCards).slice(0, 8);
                  animate(firstBatch, {
                    opacity: [0.25, 1],
                    translateY: [24, 0],
                    delay: stagger(38),
                    duration: 540,
                    ease: "outCubic",
                  });
                }
              }
            },
            { threshold: 0.08 }
          )
        : null;

    if (io) io.observe(section);
    updateScrollGlow();

    if (lenis) {
      lenis.on("scroll", scheduleUpdate);
    }
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      if (lenis) {
        lenis.off("scroll", scheduleUpdate);
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [loopCards.length, lenis]);

  // Anime.js unlimited horizontal auto-movement (20 cards repeating seamlessly)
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

      // Calm cinematic drift (~38px/s for standard rows, ~34px/s for Top 10)
      const speed = isTop10 ? 34 : 40;
      const durationMs = Math.max(18000, Math.round((halfWidth / speed) * 1000));

      anim = animate(track, {
        translateX: [0, -halfWidth],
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
            { rootMargin: "120px 0px 120px 0px", threshold: 0.01 }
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

  const setPausedState = (paused) => {
    isPausedByUserRef.current = paused;
    setIsUserPaused(paused);
    const anim = loopAnimRef.current;
    if (!anim) return;
    if (paused) {
      anim.pause();
    } else if (isInViewRef.current) {
      anim.play();
    }
  };

  // Manual scroll arrows advance/rewind the Anime.js track or native row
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

  // Check whether a movie is already in the watchlist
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
      {/* Ambient Scroll Light Glow Behind Cards */}
      <div className="movie-row-scroll-glow" aria-hidden="true" />

      {/* Section Heading */}
      <div className="movie-section-header">
        <div className="movie-section-heading">
          <div>
            <h2 className="movie-section-title">{title}</h2>
            {subtitle && <p className="movie-section-subtitle">{subtitle}</p>}
          </div>

          {showCount && (
            <span className="movie-section-count">
              {loopCards.length} titles
            </span>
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

      {/* Horizontal Movie Collection (auto-moving 20-card loop + scroll zoom) */}
      <div
        className={`movie-row ${isTop10 ? "movie-row-top10" : ""} ${shouldAutoLoop ? "movie-row-autoloop" : ""} ${isUserPaused ? "is-paused" : ""}`}
        ref={rowRef}
        role="list"
        aria-label={`${title} movies`}
        onMouseEnter={() => setPausedState(true)}
        onMouseLeave={() => setPausedState(false)}
        onFocusCapture={() => setPausedState(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setPausedState(false);
          }
        }}
        onTouchStart={() => setPausedState(true)}
        onTouchEnd={() => setPausedState(false)}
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
