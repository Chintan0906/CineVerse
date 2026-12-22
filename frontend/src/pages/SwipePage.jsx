import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart, Info, Star, Undo2, X } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { applyDiscoverSafety, isKidsProfileActive, usePreferences } from "../hooks/usePreferences";
import { tmdbGet, tmdbImage } from "../services/tmdbClient";
import { recordUserStreamingActivity } from "../services/movieService";
import { buildExclusionSet, detailsPath, prefersReducedMotion, toCard } from "../components/discovery/discoveryUtils";
import "../styles/feature-discovery.css";

const THRESHOLD = 110;
const FLING_MS = 280;
const LOW_WATER = 6;
const MAX_PAGES = 20;

function interleave(lists) {
  const out = [];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) if (list[i]) out.push(list[i]);
  }
  return out;
}

function isTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function modalOpen() {
  return Boolean(document.querySelector("[aria-modal='true'], .cvf-modal-backdrop"));
}

export default function SwipePage() {
  const navigate = useNavigate();
  const library = useLibrary();
  const { toggleItemInList, getListsForItem, skipTitle, unskipTitle } = library;
  const { preferences } = usePreferences();

  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [exhausted, setExhausted] = useState(false);
  const [counts, setCounts] = useState({ saved: 0, skipped: 0 });
  const [undoStack, setUndoStack] = useState([]);
  const [announcement, setAnnouncement] = useState("");

  const libraryRef = useRef(library);
  const languagesRef = useRef(preferences.languages || []);
  useEffect(() => {
    libraryRef.current = library;
    languagesRef.current = preferences.languages || [];
  });

  const seenRef = useRef(new Set());
  const pageRef = useRef(0);
  const loadingRef = useRef(false);
  const exhaustedRef = useRef(false);
  const cardRef = useRef(null);
  const stackRef = useRef(null);
  const dragRef = useRef(null);
  const frameRef = useRef(0);
  const animatingRef = useRef(false);
  const timerRef = useRef(0);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || exhaustedRef.current) return;
    loadingRef.current = true;
    try {
      let added = 0;
      let anySuccess = false;
      // Keep paging until something new turns up (most of a page may already be seen).
      for (let tries = 0; tries < 3 && added === 0 && !exhaustedRef.current; tries++) {
        const page = ++pageRef.current;
        const kids = isKidsProfileActive();
        const langs = languagesRef.current;
        const exclude = buildExclusionSet(libraryRef.current, { includeSaved: true });
        const movieParams = applyDiscoverSafety(
          {
            sort_by: "popularity.desc",
            "vote_count.gte": 100,
            with_original_language: langs.length ? langs.join("|") : undefined,
            page,
          },
          "movie"
        );
        const sources = [];
        // Trending isn't filterable, so kids profiles get safety-filtered TV discover instead.
        if (kids) {
          sources.push(
            tmdbGet("discover/tv", applyDiscoverSafety({ sort_by: "popularity.desc", "vote_count.gte": 50, page }, "tv")).then((d) => ({
              d,
              tv: true,
            }))
          );
        } else {
          sources.push(tmdbGet("trending/all/week", { page }).then((d) => ({ d, tv: null })));
        }
        sources.push(tmdbGet("discover/movie", movieParams).then((d) => ({ d, tv: false })));

        const settled = await Promise.allSettled(sources);
        const lists = [];
        let allDone = true;
        for (const result of settled) {
          if (result.status !== "fulfilled") continue;
          anySuccess = true;
          const { d, tv } = result.value;
          if (page < Math.min(Number(d?.total_pages) || 0, MAX_PAGES)) allDone = false;
          lists.push(
            (d?.results || [])
              .filter((raw) => raw && raw.id && raw.poster_path && raw.media_type !== "person")
              .map((raw) => toCard(raw, tv === null ? raw.media_type === "tv" : tv))
              .filter(Boolean)
          );
        }
        if (!anySuccess) throw new Error("Couldn't reach TMDB.");
        const fresh = interleave(lists).filter((item) => {
          if (seenRef.current.has(item.id) || exclude.has(item.id)) return false;
          seenRef.current.add(item.id);
          return true;
        });
        added = fresh.length;
        if (fresh.length) setDeck((prev) => [...prev, ...fresh]);
        if (allDone) {
          exhaustedRef.current = true;
          setExhausted(true);
        }
      }
      setStatus("ready");
    } catch {
      pageRef.current = Math.max(0, pageRef.current - 1);
      setStatus("error");
    } finally {
      loadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (status === "error" || exhausted) return;
    if (deck.length - index < LOW_WATER) loadMore();
  }, [deck.length, index, status, exhausted, loadMore]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      clearTimeout(timerRef.current);
    },
    []
  );

  const current = deck[index] || null;

  const commit = useCallback(
    (dir, movie) => {
      if (!movie) return;
      if (dir === "right") {
        const already = getListsForItem(movie.id).includes("watch-later");
        const wasAdded = already ? false : toggleItemInList("watch-later", movie);
        void recordUserStreamingActivity(movie, { userRating: 4, skipped: false });
        setUndoStack((s) => [...s.slice(-49), { movie, action: "save", wasAdded }]);
        setCounts((c) => ({ ...c, saved: c.saved + 1 }));
        setAnnouncement(`Saved ${movie.title} to Watch Later`);
      } else {
        skipTitle(movie);
        void recordUserStreamingActivity(movie, { userRating: 1, skipped: true });
        setUndoStack((s) => [...s.slice(-49), { movie, action: "skip" }]);
        setCounts((c) => ({ ...c, skipped: c.skipped + 1 }));
        setAnnouncement(`Skipped ${movie.title}`);
      }
      if (stackRef.current) stackRef.current.style.setProperty("--cvd-progress", "0");
      setIndex((i) => i + 1);
    },
    [getListsForItem, toggleItemInList, skipTitle]
  );

  const fling = useCallback(
    (dir, fromDrag = null) => {
      const movie = deck[index];
      if (!movie || animatingRef.current) return;
      const el = cardRef.current;
      if (!el || prefersReducedMotion()) {
        commit(dir, movie);
        return;
      }
      animatingRef.current = true;
      const sign = dir === "right" ? 1 : -1;
      const dy = fromDrag?.dy || 0;
      el.style.transition = `transform ${FLING_MS}ms cubic-bezier(.2,.7,.3,1), opacity ${FLING_MS}ms ease`;
      el.style.setProperty(dir === "right" ? "--cvd-like" : "--cvd-nope", "1");
      el.style.transform = `translate3d(${sign * (window.innerWidth + 240)}px, ${dy * 0.3}px, 0) rotate(${sign * 28}deg)`;
      el.style.opacity = "0.6";
      if (stackRef.current) stackRef.current.style.setProperty("--cvd-progress", "1");
      timerRef.current = setTimeout(() => {
        animatingRef.current = false;
        commit(dir, movie);
      }, FLING_MS);
    },
    [deck, index, commit]
  );

  const undo = useCallback(() => {
    if (animatingRef.current) return;
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    if (last.action === "save") {
      if (last.wasAdded) toggleItemInList("watch-later", last.movie);
      setCounts((c) => ({ ...c, saved: Math.max(0, c.saved - 1) }));
    } else {
      unskipTitle(last.movie.id);
      setCounts((c) => ({ ...c, skipped: Math.max(0, c.skipped - 1) }));
    }
    setUndoStack((s) => s.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    setAnnouncement(`Brought back ${last.movie.title}`);
  }, [undoStack, toggleItemInList, unskipTitle]);

  const openInfo = useCallback(() => {
    if (current) navigate(detailsPath(current));
  }, [current, navigate]);

  // Keyboard controls
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target) || modalOpen()) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        fling("left");
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        fling("right");
      } else if (event.key === "ArrowUp" || event.key === "Enter") {
        // Let Enter activate focused buttons and links normally
        if (event.key === "Enter" && event.target instanceof Element && event.target.closest("button, a")) return;
        event.preventDefault();
        openInfo();
      } else if ((event.key === "z" || event.key === "Backspace") && undoStack.length) {
        event.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fling, openInfo, undo, undoStack.length]);

  // ---------- Pointer drag ----------
  const applyDrag = () => {
    frameRef.current = 0;
    const drag = dragRef.current;
    const el = cardRef.current;
    if (!drag || !el) return;
    const { dx, dy } = drag;
    el.style.transform = `translate3d(${dx}px, ${dy * 0.3}px, 0) rotate(${dx * 0.06}deg)`;
    el.style.setProperty("--cvd-like", String(Math.min(Math.max(dx / THRESHOLD, 0), 1)));
    el.style.setProperty("--cvd-nope", String(Math.min(Math.max(-dx / THRESHOLD, 0), 1)));
    if (stackRef.current) stackRef.current.style.setProperty("--cvd-progress", String(Math.min(Math.abs(dx) / THRESHOLD, 1)));
  };

  const onPointerDown = (event) => {
    if (animatingRef.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("button, a")) return;
    const el = cardRef.current;
    if (!el) return;
    el.setPointerCapture?.(event.pointerId);
    el.style.transition = "none";
    dragRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 };
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    if (!frameRef.current) frameRef.current = requestAnimationFrame(applyDrag);
  };

  const snapBack = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = prefersReducedMotion() ? "none" : "transform 220ms cubic-bezier(.2,.8,.3,1.2)";
    el.style.transform = "";
    el.style.setProperty("--cvd-like", "0");
    el.style.setProperty("--cvd-nope", "0");
    if (stackRef.current) stackRef.current.style.setProperty("--cvd-progress", "0");
  };

  const onPointerUp = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    if (event.type !== "pointercancel" && Math.abs(drag.dx) > THRESHOLD) fling(drag.dx > 0 ? "right" : "left", drag);
    else snapBack();
  };

  const visible = deck.slice(index, index + 3);
  const lastAction = undoStack[undoStack.length - 1];

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container cvd-swipe">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <Heart size={14} aria-hidden="true" /> Swipe to decide
            </span>
            <h1 className="cvf-title">Swipe right to save, left to skip</h1>
            <p className="cvf-sub" id="cvd-swipe-help">
              Drag the card, use the buttons, or press ← to skip, → to save and ↑ or Enter for details.
            </p>
          </div>
          <p className="cvd-swipe-counter" aria-label={`${counts.saved} saved, ${counts.skipped} skipped this session`}>
            <strong>{counts.saved}</strong> saved · <strong>{counts.skipped}</strong> skipped
          </p>
        </header>

        <div className="cvd-swipe-area">
          <div className="cvd-swipe-stack" ref={stackRef}>
            {visible.length === 0 && status === "loading" && <div className="cvf-skeleton cvd-swipe-skeleton" aria-label="Loading titles" />}

            {visible.length === 0 && status === "error" && (
              <div className="cvf-empty cvd-swipe-empty">
                <p>We couldn't load titles to swipe.</p>
                <button
                  type="button"
                  className="cvf-btn cvf-btn-primary"
                  onClick={() => {
                    setStatus("loading");
                    loadMore();
                  }}
                >
                  Try again
                </button>
              </div>
            )}

            {visible.length === 0 && status === "ready" && exhausted && (
              <div className="cvf-empty cvd-swipe-empty">
                <p>You've gone through everything we could find. Check your Watch Later list or come back next week for new trending titles.</p>
                <button type="button" className="cvf-btn cvf-btn-primary" onClick={() => navigate("/?tab=Watchlist")}>
                  Open my list
                </button>
              </div>
            )}

            {visible.length === 0 && status === "ready" && !exhausted && <div className="cvf-skeleton cvd-swipe-skeleton" aria-label="Loading titles" />}

            {visible
              .map((movie, depth) => {
                const isTop = depth === 0;
                return (
                  <article
                    key={movie.id}
                    ref={isTop ? cardRef : undefined}
                    className={`cvd-swipe-card${isTop ? " is-top" : ""}`}
                    data-depth={depth}
                    aria-hidden={isTop ? undefined : "true"}
                    aria-label={isTop ? `${movie.title}${movie.year ? `, ${movie.year}` : ""}` : undefined}
                    aria-describedby={isTop ? "cvd-swipe-help" : undefined}
                    onPointerDown={isTop ? onPointerDown : undefined}
                    onPointerMove={isTop ? onPointerMove : undefined}
                    onPointerUp={isTop ? onPointerUp : undefined}
                    onPointerCancel={isTop ? onPointerUp : undefined}
                  >
                    <img src={tmdbImage(movie.posterPath, "w500")} alt="" draggable="false" loading={depth > 1 ? "lazy" : "eager"} />
                    <span className="cvd-stamp cvd-stamp-like" aria-hidden="true">
                      LIKE
                    </span>
                    <span className="cvd-stamp cvd-stamp-nope" aria-hidden="true">
                      NOPE
                    </span>
                    <div className="cvd-swipe-info">
                      <h2>{movie.title}</h2>
                      <div className="cvd-meta">
                        {movie.year && <span>{movie.year}</span>}
                        {movie.rating && (
                          <span className="cvd-rating">
                            <Star size={13} aria-hidden="true" /> {movie.rating}
                          </span>
                        )}
                        <span className="cvf-badge">{movie.mediaType === "tv" ? "Series" : "Movie"}</span>
                        {movie.genres
                          .filter((g) => g !== "Cinema")
                          .slice(0, 2)
                          .map((g) => (
                            <span key={g} className="cvf-badge">
                              {g}
                            </span>
                          ))}
                      </div>
                      {movie.overview && <p>{movie.overview}</p>}
                    </div>
                  </article>
                );
              })
              .reverse()}
          </div>

          <div className="cvd-swipe-actions">
            <button type="button" className="cvd-round cvd-round-nope" onClick={() => fling("left")} disabled={!current} aria-label="Nope, skip this title">
              <X size={28} aria-hidden="true" />
            </button>
            <button type="button" className="cvd-round cvd-round-small" onClick={undo} disabled={!lastAction} aria-label={lastAction ? `Undo ${lastAction.action === "save" ? "save" : "skip"} of ${lastAction.movie.title}` : "Undo"}>
              <Undo2 size={20} aria-hidden="true" />
            </button>
            <button type="button" className="cvd-round cvd-round-small" onClick={openInfo} disabled={!current} aria-label="Open details">
              <Info size={20} aria-hidden="true" />
            </button>
            <button type="button" className="cvd-round cvd-round-like" onClick={() => fling("right")} disabled={!current} aria-label="Save to Watch Later">
              <Heart size={28} aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="cvf-visually-hidden" role="status" aria-live="polite">
          {announcement}
        </p>
      </main>
      <Footer />
    </div>
  );
}
