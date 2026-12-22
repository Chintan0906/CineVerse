import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, ChevronLeft, Layers, ListPlus, Star } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { tmdbGet, tmdbImage } from "../services/tmdbClient";
import { toCard } from "../components/discovery/discoveryUtils";
import "../styles/feature-discovery.css";

function snippet(text, max = 220) {
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text;
}

export default function CollectionPage() {
  const { id } = useParams();
  const { history, watchLog, markWatched, unmarkWatched, createList, addItemsToList } = useLibrary();
  const { showToast } = useToast();
  const [state, setState] = useState({ id: null, status: "loading", data: null });

  useEffect(() => {
    let cancelled = false;
    tmdbGet(`collection/${id}`)
      .then((data) => {
        if (!cancelled) setState({ id, status: data?.id ? "ready" : "error", data });
      })
      .catch(() => {
        if (!cancelled) setState({ id, status: "error", data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const status = state.id === id ? state.status : "loading";
  const collection = state.id === id ? state.data : null;

  const parts = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const raw = Array.isArray(collection?.parts) ? collection.parts : [];
    const released = [];
    const upcoming = [];
    for (const part of raw) {
      if (!part?.id) continue;
      const card = toCard(part, false);
      if (!card) continue;
      const date = part.release_date || "";
      if (date && date <= today) released.push(card);
      else upcoming.push({ ...card, upcoming: true });
    }
    released.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
    upcoming.sort((a, b) => (a.releaseDate || "9999").localeCompare(b.releaseDate || "9999"));
    return [...released, ...upcoming];
  }, [collection]);

  const watchedIds = useMemo(() => {
    const ids = new Set();
    for (const item of history || []) {
      if (item.completed || Number(item.progressPercent) >= 85) ids.add(String(item.tmdbId || item.id));
    }
    for (const event of watchLog || []) if (event?.id) ids.add(String(event.id));
    return ids;
  }, [history, watchLog]);

  const releasedParts = parts.filter((p) => !p.upcoming);
  const watchedCount = releasedParts.filter((p) => watchedIds.has(p.id)).length;
  const percent = releasedParts.length ? Math.round((watchedCount / releasedParts.length) * 100) : 0;

  const toggleWatched = (part) => {
    if (watchedIds.has(part.id)) {
      unmarkWatched(part.id);
      showToast(`Marked “${part.title}” as unwatched`, { type: "info" });
    } else {
      markWatched(part);
      showToast(`Marked “${part.title}” as watched`, { type: "success", onUndo: () => unmarkWatched(part.id) });
    }
  };

  const saveAll = () => {
    if (!collection || parts.length === 0) return;
    const created = createList({ name: collection.name, description: "Franchise in watch order" });
    if (!created) {
      showToast("Couldn't create the list", { type: "info" });
      return;
    }
    addItemsToList(created.id, parts);
    showToast(`Saved ${parts.length} films to “${created.name}”`, { type: "success" });
  };

  const backdrop = collection?.backdrop_path ? tmdbImage(collection.backdrop_path, "w1280") : "";

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <Link to="/collections" className="cvf-btn cvf-btn-ghost cvf-btn-sm cvd-back">
          <ChevronLeft size={16} aria-hidden="true" /> All franchises
        </Link>

        {status === "loading" && (
          <div aria-busy="true" aria-label="Loading franchise">
            <div className="cvf-skeleton cvd-collection-hero-skeleton" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="cvf-skeleton cvd-timeline-skeleton" />
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="cvf-empty">
            <p>We couldn't load this franchise. It may not exist on TMDB.</p>
            <Link to="/collections" className="cvf-btn cvf-btn-primary">
              Browse franchises
            </Link>
          </div>
        )}

        {status === "ready" && collection && (
          <>
            <header className="cvd-collection-hero">
              {backdrop && <img className="cvd-collection-hero-img" src={backdrop} alt="" />}
              <div className="cvd-collection-hero-body">
                <span className="cvf-eyebrow">
                  <Layers size={14} aria-hidden="true" /> Franchise · {parts.length} film{parts.length === 1 ? "" : "s"}
                </span>
                <h1 className="cvf-title">{collection.name}</h1>
                {collection.overview && <p className="cvf-sub">{collection.overview}</p>}
                <div className="cvd-franchise-progress">
                  <div className="cvd-franchise-progress-label">
                    <strong>
                      {watchedCount} of {releasedParts.length} watched
                    </strong>
                    <span>{percent}%</span>
                  </div>
                  <div
                    className="cvf-progress"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={releasedParts.length}
                    aria-valuenow={watchedCount}
                    aria-label="Franchise progress"
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                </div>
                <div className="cvf-row">
                  <button type="button" className="cvf-btn cvf-btn-primary" onClick={saveAll} disabled={parts.length === 0}>
                    <ListPlus size={16} aria-hidden="true" /> Save all to a new list
                  </button>
                </div>
              </div>
            </header>

            <section className="cvf-section" aria-labelledby="cvd-watch-order">
              <h2 id="cvd-watch-order" className="cvf-section-title">
                Watch order
              </h2>
              {parts.length === 0 ? (
                <div className="cvf-empty">TMDB has no films listed for this franchise yet.</div>
              ) : (
                <ol className="cvd-timeline">
                  {parts.map((part, i) => {
                    const watched = watchedIds.has(part.id);
                    return (
                      <li key={part.id} className={`cvd-timeline-item${watched ? " is-watched" : ""}${part.upcoming ? " is-upcoming" : ""}`}>
                        <span className="cvd-timeline-num" aria-hidden="true">
                          {watched ? <Check size={16} /> : i + 1}
                        </span>
                        <Link to={`/movie/${part.id}`} className="cvd-timeline-poster" tabIndex={-1} aria-hidden="true">
                          {part.posterPath ? <img src={tmdbImage(part.posterPath, "w185")} alt="" loading="lazy" /> : <Layers size={24} />}
                        </Link>
                        <div className="cvd-timeline-body">
                          <Link to={`/movie/${part.id}`} className="cvd-timeline-title">
                            {part.title}
                          </Link>
                          <div className="cvd-meta">
                            {part.year ? <span>{part.year}</span> : <span>TBA</span>}
                            {part.upcoming && <span className="cvf-badge cvf-badge-accent">Upcoming</span>}
                            {!part.upcoming && part.rating && (
                              <span className="cvd-rating">
                                <Star size={13} aria-hidden="true" /> {part.rating}
                              </span>
                            )}
                            {watched && <span className="cvd-watched">Watched ✓</span>}
                          </div>
                          {part.overview && <p className="cvd-timeline-overview">{snippet(part.overview)}</p>}
                        </div>
                        {!part.upcoming && (
                          <button
                            type="button"
                            className={`cvf-btn cvf-btn-sm${watched ? "" : " cvf-btn-ghost"}`}
                            aria-pressed={watched}
                            onClick={() => toggleWatched(part)}
                          >
                            <Check size={14} aria-hidden="true" /> {watched ? "Watched" : "Mark watched"}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
