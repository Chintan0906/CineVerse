import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layers, Search } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { mapLimit, tmdbGet, tmdbImage } from "../services/tmdbClient";
import "../styles/feature-discovery.css";

const CURATED_IDS = [10, 119, 1241, 86311, 404609, 9485, 87359, 645, 10194, 263, 328, 295, 2344, 131635, 230, 84, 264];

function FranchiseTile({ collection }) {
  const image = collection.backdrop_path
    ? tmdbImage(collection.backdrop_path, "w780")
    : collection.poster_path
      ? tmdbImage(collection.poster_path, "w500")
      : "";
  const count = Array.isArray(collection.parts) ? collection.parts.length : null;
  return (
    <Link to={`/collection/${collection.id}`} className="cvd-franchise-tile">
      <div className="cvd-franchise-art">
        {image ? <img src={image} alt="" loading="lazy" /> : <Layers size={32} aria-hidden="true" />}
      </div>
      <div className="cvd-franchise-text">
        <span className="cvd-franchise-name">{collection.name}</span>
        {count !== null && (
          <span className="cvf-poster-meta">
            {count} film{count === 1 ? "" : "s"}
          </span>
        )}
      </div>
    </Link>
  );
}

function TileSkeletons({ count }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className="cvf-skeleton cvd-franchise-skeleton" />);
}

export default function CollectionsPage() {
  const [curated, setCurated] = useState(null);
  const [curatedError, setCuratedError] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({ status: "idle", results: [] });

  useEffect(() => {
    let cancelled = false;
    mapLimit(CURATED_IDS, 4, (id) => tmdbGet(`collection/${id}`)).then((results) => {
      if (cancelled) return;
      const ok = results.filter((c) => c && c.id && c.name);
      setCurated(ok);
      setCuratedError(ok.length === 0);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const trimmed = query.trim();
  useEffect(() => {
    if (trimmed.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearch((s) => ({ ...s, status: "loading" }));
      tmdbGet("search/collection", { query: trimmed }, { signal: controller.signal })
        .then((data) => {
          setSearch({ status: "done", results: (data?.results || []).filter((c) => c && c.id) });
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearch({ status: "error", results: [] });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const searching = trimmed.length >= 2;

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <Layers size={14} aria-hidden="true" /> Franchises
            </span>
            <h1 className="cvf-title">Watch the whole saga, in order</h1>
            <p className="cvf-sub">Pick a franchise to see every film in release order and track how far you've got.</p>
          </div>
        </header>

        <form className="cvd-search" role="search" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="cvd-collection-search" className="cvf-visually-hidden">
            Search franchises
          </label>
          <Search size={18} aria-hidden="true" className="cvd-search-icon" />
          <input
            id="cvd-collection-search"
            className="cvf-input"
            type="search"
            placeholder="Search franchises, e.g. Spider-Man, Shrek, Dhoom"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </form>

        {searching && (
          <section className="cvf-section" aria-live="polite" aria-busy={search.status === "loading"}>
            <h2 className="cvf-section-title">Results for “{trimmed}”</h2>
            {search.status === "loading" && (
              <div className="cvd-franchise-grid">
                <TileSkeletons count={4} />
              </div>
            )}
            {search.status === "error" && <div className="cvf-empty">Search failed. Check your connection and try again.</div>}
            {search.status === "done" && search.results.length === 0 && <div className="cvf-empty">No franchises match “{trimmed}”.</div>}
            {search.status === "done" && search.results.length > 0 && (
              <div className="cvd-franchise-grid">
                {search.results.map((c) => (
                  <FranchiseTile key={c.id} collection={c} />
                ))}
              </div>
            )}
          </section>
        )}

        <section className="cvf-section">
          <h2 className="cvf-section-title">Popular franchises</h2>
          {curated === null && (
            <div className="cvd-franchise-grid">
              <TileSkeletons count={8} />
            </div>
          )}
          {curatedError && <div className="cvf-empty">We couldn't load franchises right now. Try again in a moment.</div>}
          {curated && curated.length > 0 && (
            <div className="cvd-franchise-grid">
              {curated.map((c) => (
                <FranchiseTile key={c.id} collection={c} />
              ))}
            </div>
          )}
          <p className="cvd-note">
            Looking for the Marvel Cinematic Universe? TMDB doesn't group the MCU as one collection. Try “Avengers”, “Iron Man”,
            “Captain America” or “Thor” in the search above.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
