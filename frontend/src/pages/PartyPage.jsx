import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, PartyPopper, Plus, Search, Users, X } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { apiFetch } from "../services/apiBase";
import { tmdbList } from "../services/tmdbClient";
import { readSavedParties, readVoter, saveParty, writeVoter } from "../components/social/socialUtils";
import "../styles/feature-social.css";

const MAX_OPTIONS = 10;

function toOption(media) {
  const tmdbId = String(media?.tmdbId || media?.id || "");
  const poster = String(media?.poster || "");
  return {
    tmdbId,
    mediaType: media?.mediaType === "tv" || media?.isTV ? "tv" : "movie",
    title: media?.title || media?.name || "Untitled",
    year: String(media?.year || "").slice(0, 4),
    poster: /^https:\/\/image\.tmdb\.org\//.test(poster) ? poster : "",
  };
}

const optionKey = (o) => `${o.mediaType}-${o.tmdbId}`;

export default function PartyPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { watchlist } = useLibrary();

  const [title, setTitle] = useState("");
  const [hostName, setHostName] = useState(() => readVoter().name || "");
  const [when, setWhen] = useState("");
  const [note, setNote] = useState("");
  const [options, setOptions] = useState([]);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({ query: "", items: [], loading: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [savedParties] = useState(() => readSavedParties());

  const trimmedQuery = query.trim();

  useEffect(() => {
    if (!trimmedQuery) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      setSearch((prev) => ({ ...prev, query: trimmedQuery, loading: true }));
      tmdbList("search/multi", { query: trimmedQuery })
        .then(({ items }) => {
          if (active) setSearch({ query: trimmedQuery, items: items.slice(0, 8), loading: false });
        })
        .catch(() => {
          if (active) setSearch({ query: trimmedQuery, items: [], loading: false });
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  const selectedKeys = useMemo(() => new Set(options.map(optionKey)), [options]);
  const quickPicks = useMemo(() => (watchlist || []).slice(0, 12).map(toOption).filter((o) => /^\d+$/.test(o.tmdbId)), [watchlist]);
  const full = options.length >= MAX_OPTIONS;

  const addOption = (media) => {
    const option = toOption(media);
    if (!/^\d+$/.test(option.tmdbId)) return;
    setOptions((prev) => {
      if (prev.length >= MAX_OPTIONS || prev.some((o) => optionKey(o) === optionKey(option))) return prev;
      return [...prev, option];
    });
  };

  const removeOption = (key) => setOptions((prev) => prev.filter((o) => optionKey(o) !== key));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (title.trim().length < 2) {
      setError("Give the watch party a name.");
      return;
    }
    if (options.length === 0) {
      setError("Add at least one title to vote on.");
      return;
    }
    const scheduledMs = when ? new Date(when).getTime() : NaN;
    setSubmitting(true);
    try {
      const data = await apiFetch("/parties", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          hostName: hostName.trim(),
          note: note.trim(),
          scheduledAt: Number.isFinite(scheduledMs) ? scheduledMs : null,
          options,
        }),
      });
      saveParty({ id: data.id, hostKey: data.hostKey, title: title.trim(), createdAt: Date.now() });
      if (hostName.trim()) {
        const voter = readVoter();
        if (!voter.name) writeVoter({ ...voter, name: hostName.trim().slice(0, 40) });
      }
      showToast("Watch party created", { type: "success" });
      navigate(`/party/${data.id}`);
    } catch (err) {
      setError(err?.message || "Couldn't create the party. Try again.");
      setSubmitting(false);
    }
  };

  const showResults = Boolean(trimmedQuery);
  const resultsReady = showResults && search.query === trimmedQuery && !search.loading;

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <PartyPopper size={14} aria-hidden="true" /> Watch party
            </span>
            <h1 className="cvf-title">Plan a watch party</h1>
            <p className="cvf-sub">
              Pick up to {MAX_OPTIONS} titles, share the link, and let everyone vote on what to watch. No account needed.
            </p>
          </div>
        </header>

        <form className="cvs-party-form cvf-card" onSubmit={handleSubmit} noValidate>
          <div className="cvs-form-grid">
            <label className="cvf-label">
              Party name
              <input
                className="cvf-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                placeholder="Friday movie night"
                required
              />
            </label>
            <label className="cvf-label">
              Your name
              <input
                className="cvf-input"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                maxLength={40}
                placeholder="Asha"
              />
            </label>
            <label className="cvf-label">
              Date &amp; time (optional)
              <input
                className="cvf-input"
                type="datetime-local"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
            </label>
            <label className="cvf-label cvs-span-2">
              Note (optional)
              <textarea
                className="cvf-textarea"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
                placeholder="Bring snacks. Starting at mine."
              />
            </label>
          </div>

          <fieldset className="cvs-picker">
            <legend className="cvf-section-title">
              Titles to vote on <span className="cvf-poster-meta">({options.length}/{MAX_OPTIONS})</span>
            </legend>

            {options.length > 0 ? (
              <ul className="cvs-chip-list" aria-label="Selected titles">
                {options.map((o) => (
                  <li key={optionKey(o)}>
                    <span className="cvf-chip active cvs-selected-chip">
                      {o.poster && <img src={o.poster.replace("/w500/", "/w92/")} alt="" />}
                      <span>
                        {o.title}
                        {o.year ? ` (${o.year})` : ""}
                      </span>
                      <button
                        type="button"
                        className="cvs-chip-remove"
                        onClick={() => removeOption(optionKey(o))}
                        aria-label={`Remove ${o.title}`}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cvf-poster-meta">Search below or tap a title from your watchlist.</p>
            )}

            <label className="cvf-label cvs-search-label">
              <span className="cvf-visually-hidden">Search movies and shows</span>
              <span className="cvs-search-wrap">
                <Search size={16} aria-hidden="true" />
                <input
                  className="cvf-input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search movies and shows…"
                  disabled={full}
                />
              </span>
            </label>

            {showResults && (
              <div className="cvs-results" aria-live="polite">
                {!resultsReady ? (
                  <p className="cvf-poster-meta">
                    <Loader2 size={14} className="cvs-spin" aria-hidden="true" /> Searching…
                  </p>
                ) : search.items.length === 0 ? (
                  <p className="cvf-poster-meta">No results for “{trimmedQuery}”.</p>
                ) : (
                  <ul className="cvs-result-list">
                    {search.items.map((item) => {
                      const option = toOption(item);
                      const picked = selectedKeys.has(optionKey(option));
                      return (
                        <li key={optionKey(option)}>
                          <button
                            type="button"
                            className="cvs-result"
                            onClick={() => (picked ? removeOption(optionKey(option)) : addOption(item))}
                            disabled={!picked && full}
                            aria-pressed={picked}
                          >
                            <img src={item.poster} alt="" loading="lazy" />
                            <span className="cvs-result-text">
                              <strong>{item.title}</strong>
                              <span className="cvf-poster-meta">
                                {item.isTV ? "Series" : "Movie"}
                                {item.year ? ` · ${item.year}` : ""}
                              </span>
                            </span>
                            {picked ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {quickPicks.length > 0 && (
              <div className="cvs-quick">
                <span className="cvf-label">From your watchlist</span>
                <div className="cvf-row">
                  {quickPicks.map((o) => {
                    const picked = selectedKeys.has(optionKey(o));
                    return (
                      <button
                        key={optionKey(o)}
                        type="button"
                        className="cvf-chip"
                        aria-pressed={picked}
                        disabled={!picked && full}
                        onClick={() => (picked ? removeOption(optionKey(o)) : addOption(o))}
                      >
                        {picked ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                        {o.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </fieldset>

          {error && (
            <p className="cvs-error" role="alert">
              {error}
            </p>
          )}

          <div className="cvf-row">
            <button type="submit" className="cvf-btn cvf-btn-primary" disabled={submitting}>
              {submitting ? <Loader2 size={16} className="cvs-spin" aria-hidden="true" /> : <Users size={16} aria-hidden="true" />}
              Create party
            </button>
          </div>
        </form>

        {savedParties.length > 0 && (
          <section className="cvf-section" aria-labelledby="your-parties">
            <h2 id="your-parties" className="cvf-section-title">
              Your parties
            </h2>
            <ul className="cvs-party-list">
              {savedParties.map((p) => (
                <li key={p.id}>
                  <Link to={`/party/${p.id}`} className="cvf-card cvs-party-link">
                    <strong>{p.title || "Watch party"}</strong>
                    <span className="cvf-poster-meta">
                      Created {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "recently"} · you're the host
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
