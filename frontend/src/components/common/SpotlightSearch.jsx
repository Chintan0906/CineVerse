import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  Loader2,
  Film,
  Tv,
  ArrowRight,
  Star,
  User,
  History,
  Trash2,
  Mic,
  MicOff,
  Layers,
  Play,
  Plus,
  Check,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  searchMovies,
  searchActors,
  searchCollections,
  findByExternalId,
  prefetchActorById,
} from "../../services/movieService";
import { useLibrary } from "../../hooks/useLibrary";
import { usePreferences } from "../../hooks/usePreferences";
import {
  getSearchHistory,
  addSearchHistory,
  removeSearchHistoryItem,
  clearSearchHistory,
  getRecentClickedTitles,
  recordRecentClickedTitle,
  parseSmartQuery,
  getHighlightSegments,
  filterForKidsProfile,
  getSpeechRecognitionCtor,
} from "../../utils/searchEngine";

const QUICK_TRENDING_QUERIES = [
  "Interstellar",
  "Breaking Bad",
  "Your Name",
  "3 Idiots",
  "Spider-Man",
  "Dune",
];

function HighlightedText({ text, query }) {
  const segments = getHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark key={idx} className="cv-search-mark">
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}

function SpotlightSearch() {
  const navigate = useNavigate();
  const { watchlist, toggleWatchlist } = useLibrary();
  const { activeProfile } = usePreferences();
  const isKids = Boolean(activeProfile?.kids);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [actorResults, setActorResults] = useState([]);
  const [collectionResults, setCollectionResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [history, setHistory] = useState([]);
  const [recentTitles, setRecentTitles] = useState([]);
  const [isListening, setIsListening] = useState(false);

  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);
  const recognitionRef = useRef(null);

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const parsed = useMemo(() => parseSmartQuery(query), [query]);

  // Flat list for keyboard ArrowUp / ArrowDown navigation
  const flatItems = useMemo(() => {
    const list = [];
    if (!query.trim()) {
      recentTitles.slice(0, 6).forEach((t) => list.push({ kind: "title", data: t }));
      return list;
    }
    collectionResults.forEach((c) => list.push({ kind: "collection", data: c }));
    actorResults.forEach((p) => list.push({ kind: "person", data: p }));
    results.forEach((t) => list.push({ kind: "title", data: t }));
    return list;
  }, [query, recentTitles, collectionResults, actorResults, results]);

  const previewItem = useMemo(() => {
    if (activeIndex >= 0 && flatItems[activeIndex]?.kind === "title") {
      return flatItems[activeIndex].data;
    }
    const firstTitle = flatItems.find((entry) => entry.kind === "title");
    return firstTitle ? firstTitle.data : null;
  }, [activeIndex, flatItems]);

  const isSaved = useCallback(
    (item) => {
      if (!item) return false;
      const idStr = String(item.id || item.tmdbId || "");
      return watchlist.some((saved) => String(saved?.id || saved?.tmdbId || saved) === idStr);
    },
    [watchlist]
  );

  // Global keyboard shortcut Ctrl+K / Cmd+K / "/"
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping =
        ["INPUT", "TEXTAREA", "SELECT"].includes(tag) ||
        document.activeElement?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === "/" && !isTyping && !isOpen) {
        e.preventDefault();
        setIsOpen(true);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Reset / load history when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setHistory(getSearchHistory());
      setRecentTitles(filterForKidsProfile(getRecentClickedTitles(), isKids));
      setActiveIndex(-1);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery("");
      setResults([]);
      setActorResults([]);
      setCollectionResults([]);
      setActiveIndex(-1);
      if (abortRef.current) abortRef.current.abort();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        setIsListening(false);
      }
    }
  }, [isOpen, isKids]);

  // Debounced search with AbortController
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (abortRef.current) abortRef.current.abort();

    const raw = query.trim();
    if (!raw) {
      setResults([]);
      setActorResults([]);
      setCollectionResults([]);
      setLoading(false);
      setActiveIndex(-1);
      return undefined;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setActiveIndex(-1);

    debounceRef.current = setTimeout(async () => {
      try {
        // Direct IMDb ID
        if (parsed.directId?.kind === "imdb") {
          const found = await findByExternalId(parsed.directId.id, { signal: controller.signal });
          if (!controller.signal.aborted) {
            setResults(filterForKidsProfile(found, isKids).slice(0, 6));
            setActorResults([]);
            setCollectionResults([]);
          }
          return;
        }

        // Direct TMDB URL / ID
        if (parsed.directId?.kind === "tmdb") {
          setLoading(false);
          return;
        }

        const effective = parsed.resolvedAlias || parsed.cleanQuery || raw;
        const [items, people, collections] = await Promise.all([
          parsed.scope === "actor" || parsed.scope === "collection"
            ? Promise.resolve([])
            : searchMovies(effective, { signal: controller.signal }),
          parsed.scope === "collection"
            ? Promise.resolve([])
            : searchActors(effective, { signal: controller.signal }),
          parsed.scope === "actor"
            ? Promise.resolve([])
            : searchCollections(effective, { signal: controller.signal }),
        ]);

        if (controller.signal.aborted) return;

        let filteredTitles = filterForKidsProfile(items || [], isKids);
        if (parsed.scope === "movie") {
          filteredTitles = filteredTitles.filter((m) => !(m.mediaType === "tv" || m.isTV));
        } else if (parsed.scope === "tv") {
          filteredTitles = filteredTitles.filter((m) => Boolean(m.mediaType === "tv" || m.isTV));
        } else if (parsed.scope === "anime") {
          filteredTitles = filteredTitles.filter((m) => {
            const genres = Array.isArray(m.genres) ? m.genres : [m.genre];
            return genres.some((g) => /anim/i.test(String(g || "")));
          });
        } else if (parsed.scope === "bollywood") {
          filteredTitles = filteredTitles.filter(
            (m) => String(m.originalLanguage || m.original_language || "").toLowerCase() === "hi"
          );
        }

        setResults(filteredTitles.slice(0, 6));
        setActorResults((people || []).slice(0, 3));
        setCollectionResults((collections || []).slice(0, 2));
      } catch (err) {
        if (err?.name !== "AbortError") {
          setResults([]);
          setActorResults([]);
          setCollectionResults([]);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, parsed, isKids]);

  if (!isOpen) return null;

  const openTitle = (item, autoPlay = false) => {
    recordRecentClickedTitle(item);
    if (query.trim()) addSearchHistory(query.trim());
    setIsOpen(false);
    const isTv = Boolean(item.mediaType === "tv" || item.isTV);
    const target = autoPlay
      ? `/movie/${item.id}?play=true${isTv ? "&type=tv&season=1&episode=1" : ""}`
      : `/movie/${item.id}${isTv ? "?type=tv" : ""}`;
    navigate(target, {
      state: { movie: item, mediaType: isTv ? "tv" : "movie", isTV: isTv, autoPlay },
    });
  };

  const openPerson = (person) => {
    if (query.trim()) addSearchHistory(query.trim());
    setIsOpen(false);
    navigate(`/actor/${person.id}`, { state: { actor: person } });
  };

  const openCollection = (col) => {
    if (query.trim()) addSearchHistory(query.trim());
    setIsOpen(false);
    navigate(`/collection/${col.id}`);
  };

  const submitFullSearch = (overrideQuery) => {
    const q = String(overrideQuery ?? query).trim();
    if (!q) {
      setIsOpen(false);
      navigate("/search");
      return;
    }
    if (parsed.directId?.kind === "tmdb") {
      setIsOpen(false);
      navigate(
        `/movie/${parsed.directId.id}${parsed.directId.mediaType === "tv" ? "?type=tv" : ""}`
      );
      return;
    }
    addSearchHistory(q);
    setIsOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  const toggleVoice = () => {
    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) return;
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => setIsListening(true);
      rec.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript || "";
        if (transcript) setQuery(transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === "ArrowUp") {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    } else if (e.key === "Enter") {
      if (activeIndex >= 0 && flatItems[activeIndex]) {
        e.preventDefault();
        const selected = flatItems[activeIndex];
        if (selected.kind === "title") openTitle(selected.data, e.shiftKey);
        else if (selected.kind === "person") openPerson(selected.data);
        else if (selected.kind === "collection") openCollection(selected.data);
      } else if (query.trim()) {
        e.preventDefault();
        submitFullSearch();
      }
    }
  };

  const highlightText = parsed.resolvedAlias || parsed.cleanQuery || query.trim();
  const hasAnyResults =
    collectionResults.length > 0 || actorResults.length > 0 || results.length > 0;

  let runningIndex = -1;

  return (
    <div
      className="cv-spotlight-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Spotlight Search"
    >
      <div className={`cv-spotlight-modal ${previewItem ? "has-preview" : ""}`}>
        <div className="cv-spotlight-input-row">
          {loading ? <Loader2 size={18} className="spinning-loader" /> : <Search size={18} />}
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search movies, series, anime, tt-ID, or 'hindi thriller 2020+'..."
            aria-label="Quick search"
            autoComplete="off"
          />
          {speechSupported && (
            <button
              type="button"
              className={`cv-spotlight-voice ${isListening ? "is-listening" : ""}`}
              onClick={toggleVoice}
              aria-label={isListening ? "Stop voice search" : "Voice search"}
              title={isListening ? "Listening..." : "Search by voice"}
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
          )}
          <kbd className="cv-spotlight-kbd">ESC</kbd>
          <button
            type="button"
            className="cv-spotlight-close"
            onClick={() => setIsOpen(false)}
            aria-label="Close spotlight search"
          >
            <X size={16} />
          </button>
        </div>

        {/* Parsed smart chips / alias notice */}
        {query.trim() && (parsed.chips.length > 0 || parsed.resolvedAlias) && (
          <div className="cv-spotlight-smart-bar">
            <Sparkles size={12} />
            {parsed.resolvedAlias && (
              <span className="cv-spotlight-chip is-alias">
                Showing results for <strong>{parsed.resolvedAlias}</strong>
              </span>
            )}
            {parsed.chips.map((chip) => (
              <span key={chip} className="cv-spotlight-chip">
                {chip}
              </span>
            ))}
          </div>
        )}

        <div className="cv-spotlight-body">
          <div className="cv-spotlight-list-pane">
            {/* EMPTY STATE: Recent searches, Recently clicked, Trending */}
            {!query.trim() && (
              <div className="cv-spotlight-empty-state">
                {history.length > 0 && (
                  <div className="cv-spotlight-group">
                    <div className="cv-spotlight-group-head">
                      <span>
                        <History size={12} /> Recent searches
                      </span>
                      <button
                        type="button"
                        className="cv-spotlight-clear-link"
                        onClick={() => setHistory(clearSearchHistory())}
                      >
                        <Trash2 size={11} /> Clear all
                      </button>
                    </div>
                    <div className="cv-spotlight-chips-row">
                      {history.map((item) => (
                        <div key={item} className="cv-search-history-chip">
                          <button
                            type="button"
                            className="cv-history-chip-text"
                            onClick={() => setQuery(item)}
                          >
                            {item}
                          </button>
                          <button
                            type="button"
                            className="cv-history-chip-x"
                            aria-label={`Remove ${item}`}
                            onClick={() => setHistory(removeSearchHistoryItem(item))}
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {recentTitles.length > 0 && (
                  <div className="cv-spotlight-group">
                    <div className="cv-spotlight-group-head">
                      <span>Recently opened</span>
                    </div>
                    <div className="cv-spotlight-results">
                      {recentTitles.slice(0, 6).map((item) => {
                        runningIndex += 1;
                        const idx = runningIndex;
                        const isTv = Boolean(item.mediaType === "tv" || item.isTV);
                        return (
                          <button
                            key={`recent-${item.mediaType}-${item.id}`}
                            type="button"
                            className={`cv-spotlight-item ${activeIndex === idx ? "is-active" : ""}`}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => openTitle(item)}
                          >
                            {item.poster && (
                              <img
                                src={item.poster}
                                alt={item.title}
                                className="cv-spotlight-thumb"
                                loading="lazy"
                              />
                            )}
                            <div className="cv-spotlight-item-info">
                              <span className="cv-spotlight-item-title">{item.title}</span>
                              <span className="cv-spotlight-item-meta">
                                {isTv ? <Tv size={11} /> : <Film size={11} />}
                                <span>{isTv ? "Series" : "Movie"}</span>
                                {item.year && <span>· {item.year}</span>}
                              </span>
                            </div>
                            <ArrowRight size={15} className="cv-spotlight-arrow" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="cv-spotlight-group">
                  <div className="cv-spotlight-group-head">
                    <span>
                      <TrendingUp size={12} /> Trending searches
                    </span>
                  </div>
                  <div className="cv-spotlight-chips-row">
                    {QUICK_TRENDING_QUERIES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        className="cv-trending-chip"
                        onClick={() => setQuery(term)}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* DIRECT TMDB URL / ID MATCH */}
            {query.trim() && parsed.directId?.kind === "tmdb" && (
              <div className="cv-spotlight-results">
                <button
                  type="button"
                  className="cv-spotlight-item is-active"
                  onClick={() => submitFullSearch()}
                >
                  <div className="cv-spotlight-icon-thumb">
                    <Film size={16} />
                  </div>
                  <div className="cv-spotlight-item-info">
                    <span className="cv-spotlight-item-title">
                      Open TMDB {parsed.directId.mediaType.toUpperCase()} #{parsed.directId.id}
                    </span>
                    <span className="cv-spotlight-item-meta">Press Enter to jump straight to title</span>
                  </div>
                  <ArrowRight size={15} className="cv-spotlight-arrow" />
                </button>
              </div>
            )}

            {/* ACTIVE GROUPED RESULTS */}
            {query.trim() && hasAnyResults && (
              <div className="cv-spotlight-results">
                {collectionResults.length > 0 && (
                  <>
                    <div className="cv-spotlight-section-label">
                      <Layers size={11} /> Franchises &amp; Collections
                    </div>
                    {collectionResults.map((col) => {
                      runningIndex += 1;
                      const idx = runningIndex;
                      return (
                        <button
                          key={`sp-col-${col.id}`}
                          type="button"
                          className={`cv-spotlight-item ${activeIndex === idx ? "is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => openCollection(col)}
                        >
                          {col.poster ? (
                            <img
                              src={col.poster}
                              alt={col.name}
                              className="cv-spotlight-thumb"
                              loading="lazy"
                            />
                          ) : (
                            <div className="cv-spotlight-icon-thumb">
                              <Layers size={16} />
                            </div>
                          )}
                          <div className="cv-spotlight-item-info">
                            <span className="cv-spotlight-item-title">
                              <HighlightedText text={col.name} query={highlightText} />
                            </span>
                            <span className="cv-spotlight-item-meta">Collection · Watch order</span>
                          </div>
                          <ArrowRight size={15} className="cv-spotlight-arrow" />
                        </button>
                      );
                    })}
                  </>
                )}

                {actorResults.length > 0 && (
                  <>
                    <div className="cv-spotlight-section-label">
                      <User size={11} /> People
                    </div>
                    {actorResults.map((person) => {
                      runningIndex += 1;
                      const idx = runningIndex;
                      return (
                        <button
                          key={`sp-person-${person.id}`}
                          type="button"
                          className={`cv-spotlight-item ${activeIndex === idx ? "is-active" : ""}`}
                          onMouseEnter={() => {
                            setActiveIndex(idx);
                            prefetchActorById(person.id);
                          }}
                          onFocus={() => prefetchActorById(person.id)}
                          onClick={() => openPerson(person)}
                        >
                          <img
                            src={person.profile}
                            alt={person.name}
                            className="cv-spotlight-thumb is-person"
                            loading="lazy"
                          />
                          <div className="cv-spotlight-item-info">
                            <span className="cv-spotlight-item-title">
                              <HighlightedText text={person.name} query={highlightText} />
                            </span>
                            <span className="cv-spotlight-item-meta">
                              <User size={11} />
                              <span>{person.department || "Actor"}</span>
                              {person.knownFor?.length > 0 && <span>· {person.knownFor[0]}</span>}
                            </span>
                          </div>
                          <ArrowRight size={15} className="cv-spotlight-arrow" />
                        </button>
                      );
                    })}
                  </>
                )}

                {results.length > 0 && (
                  <>
                    <div className="cv-spotlight-section-label">
                      <Film size={11} /> Movies &amp; Series
                    </div>
                    {results.map((item) => {
                      runningIndex += 1;
                      const idx = runningIndex;
                      const isTv = Boolean(item.mediaType === "tv" || item.isTV);
                      return (
                        <button
                          key={`${item.id}-${isTv ? "tv" : "mv"}`}
                          type="button"
                          className={`cv-spotlight-item ${activeIndex === idx ? "is-active" : ""}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={(e) => openTitle(item, e.shiftKey)}
                        >
                          {item.poster ? (
                            <img
                              src={item.poster}
                              alt={item.title}
                              className="cv-spotlight-thumb"
                              loading="lazy"
                            />
                          ) : (
                            <div className="cv-spotlight-icon-thumb">
                              {isTv ? <Tv size={16} /> : <Film size={16} />}
                            </div>
                          )}
                          <div className="cv-spotlight-item-info">
                            <span className="cv-spotlight-item-title">
                              <HighlightedText text={item.title} query={highlightText} />
                            </span>
                            <span className="cv-spotlight-item-meta">
                              {isTv ? <Tv size={11} /> : <Film size={11} />}
                              <span>{isTv ? "Series" : "Movie"}</span>
                              {item.year && <span>· {item.year}</span>}
                              {item.rating && (
                                <span className="cv-spotlight-rating">
                                  <Star size={11} fill="currentColor" />
                                  {item.rating}
                                </span>
                              )}
                            </span>
                          </div>
                          <ArrowRight size={15} className="cv-spotlight-arrow" />
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}

            {query.trim() && !loading && !hasAnyResults && !parsed.directId && (
              <div className="cv-spotlight-no-results">
                <span>No instant matches for &ldquo;{query.trim()}&rdquo;</span>
                <button
                  type="button"
                  className="cv-spotlight-full-btn"
                  onClick={() => submitFullSearch()}
                >
                  Deep search &amp; suggestions
                </button>
              </div>
            )}
          </div>

          {/* DESKTOP QUICK PREVIEW PANE */}
          {previewItem && (
            <aside className="cv-spotlight-preview" aria-label="Selected title preview">
              <div className="cv-spotlight-preview-art">
                <img
                  src={previewItem.backdrop || previewItem.poster}
                  alt={previewItem.title}
                />
                <div className="cv-spotlight-preview-scrim" />
              </div>
              <div className="cv-spotlight-preview-meta">
                <h4>{previewItem.title}</h4>
                <div className="cv-spotlight-preview-tags">
                  <span>{previewItem.isTV || previewItem.mediaType === "tv" ? "Series" : "Movie"}</span>
                  {previewItem.year && <span>{previewItem.year}</span>}
                  {previewItem.rating && (
                    <span className="cv-spotlight-rating">
                      <Star size={11} fill="currentColor" />
                      {previewItem.rating}
                    </span>
                  )}
                </div>
                {previewItem.overview && (
                  <p className="cv-spotlight-preview-desc">{previewItem.overview}</p>
                )}
                <div className="cv-spotlight-preview-actions">
                  <button
                    type="button"
                    className="cv-sp-btn-primary"
                    onClick={() => openTitle(previewItem, true)}
                  >
                    <Play size={13} fill="currentColor" /> Play
                  </button>
                  <button
                    type="button"
                    className="cv-sp-btn-secondary"
                    onClick={() => toggleWatchlist(previewItem)}
                  >
                    {isSaved(previewItem) ? <Check size={13} /> : <Plus size={13} />}
                    {isSaved(previewItem) ? "Saved" : "List"}
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>

        <div className="cv-spotlight-hint">
          <span>
            <kbd>↑</kbd><kbd>↓</kbd> navigate · <kbd>Enter</kbd> open · <kbd>Shift</kbd>+<kbd>Enter</kbd> play
            · Prefixes: <code>movie:</code> <code>anime:</code> <code>bollywood:</code> <code>actor:</code>
          </span>
          <button
            type="button"
            className="cv-spotlight-full-btn"
            onClick={() => submitFullSearch()}
          >
            {query.trim() ? "View all results" : "Open Full Search"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SpotlightSearch;
