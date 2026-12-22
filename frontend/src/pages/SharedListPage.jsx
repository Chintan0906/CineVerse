import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, Bookmark, Check, Share2 } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { mapLimit, normalizeTMDBMovie, tmdbGet } from "../services/tmdbClient";
import { buildShareUrl, decodeSharedList } from "../utils/shareCodec";
import { shareWithToast, titleHref } from "../components/social/socialUtils";
import "../styles/feature-social.css";

export default function SharedListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { watchlist, createList, addItemsToList } = useLibrary();

  const encoded = searchParams.get("d");
  const shared = useMemo(() => decodeSharedList(encoded), [encoded]);
  // Results are keyed by the encoded payload so a new link shows skeletons without resetting state in the effect
  const [loaded, setLoaded] = useState({ key: null, movies: [] });
  const loading = Boolean(shared) && loaded.key !== encoded;
  const movies = loading ? [] : loaded.movies;

  useEffect(() => {
    if (!shared) return undefined;
    document.title = `${shared.name} | CineVerse`;
    let active = true;
    mapLimit(shared.items, 5, (it) =>
      tmdbGet(`${it.mediaType}/${it.id}`).then((raw) => normalizeTMDBMovie(raw, it.mediaType === "tv"))
    ).then((results) => {
      if (!active) return;
      setLoaded({ key: encoded, movies: results.filter(Boolean) });
    });
    return () => {
      active = false;
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [shared, encoded]);

  const savedIds = useMemo(
    () => new Set((watchlist || []).map((m) => String(m.tmdbId || m.id || ""))),
    [watchlist]
  );

  const handleSave = () => {
    if (!shared || movies.length === 0) return;
    const created = createList({ name: shared.name, description: shared.description });
    if (!created) {
      showToast("Couldn't create the list", { type: "info" });
      return;
    }
    addItemsToList(created.id, movies);
    showToast(`Saved "${created.name}" to your lists`, { type: "success" });
    navigate("/?tab=Watchlist");
  };

  const handleShare = () => {
    if (!shared) return;
    shareWithToast(showToast, {
      title: shared.name,
      text: "My CineVerse list: " + shared.name,
      url: buildShareUrl({
        name: shared.name,
        description: shared.description,
        items: movies.length ? movies : shared.items,
      }),
    });
  };

  if (!shared) {
    return (
      <div className="cvf-page">
        <Navbar />
        <main className="cvf-container">
          <div className="cvf-empty cvs-broken">
            <AlertTriangle size={36} aria-hidden="true" />
            <h1 className="cvf-section-title">This link is broken</h1>
            <p>The shared list link is incomplete or was copied incorrectly. Ask your friend to share it again.</p>
            <Link to="/" className="cvf-btn cvf-btn-primary">
              Browse CineVerse
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const count = loading ? shared.items.length : movies.length;

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">Shared list</span>
            <h1 className="cvf-title">{shared.name}</h1>
            {shared.description && <p className="cvf-sub">{shared.description}</p>}
            <p className="cvf-poster-meta cvs-mt-8">
              {count} {count === 1 ? "title" : "titles"} · shared from CineVerse
            </p>
          </div>
          <div className="cvf-row">
            <button
              type="button"
              className="cvf-btn cvf-btn-primary"
              onClick={handleSave}
              disabled={loading || movies.length === 0}
            >
              <Bookmark size={16} aria-hidden="true" />
              Save as my list
            </button>
            <button type="button" className="cvf-btn" onClick={handleShare}>
              <Share2 size={16} aria-hidden="true" />
              Share
            </button>
          </div>
        </header>

        {loading ? (
          <div className="cvf-grid" aria-busy="true" aria-label="Loading titles">
            {shared.items.slice(0, 18).map((it) => (
              <div key={`${it.mediaType}-${it.id}`}>
                <div className="cvf-skeleton cvs-skeleton-poster" />
                <div className="cvf-skeleton cvs-skeleton-line" />
              </div>
            ))}
          </div>
        ) : movies.length === 0 ? (
          <div className="cvf-empty">
            <p>None of the titles in this list could be loaded right now. Try again in a moment.</p>
          </div>
        ) : (
          <ul className="cvf-grid cvs-plain-list">
            {movies.map((movie) => {
              const saved = savedIds.has(String(movie.id));
              return (
                <li key={`${movie.mediaType}-${movie.id}`}>
                  <Link to={titleHref(movie.id, movie.isTV ? "tv" : "movie")} className="cvf-poster-tile"
                    aria-label={`${movie.title}${saved ? " (saved)" : ""}`}
                  >
                    <img src={movie.poster} alt="" loading="lazy" />
                    {saved && (
                      <span className="cvf-badge cvf-badge-accent cvs-tile-badge">
                        <Check size={12} aria-hidden="true" /> Saved
                      </span>
                    )}
                  </Link>
                  <div className="cvf-poster-caption">{movie.title}</div>
                  <div className="cvf-poster-meta">
                    {[movie.year, movie.isTV ? "Series" : "Movie"].filter(Boolean).join(" · ")}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
