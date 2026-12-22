import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clock, Film, History as HistoryIcon, ListChecks, PlayCircle, Search, Trash2, Tv } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { useToast } from "../context/ToastContext";
import { todayIso } from "../utils/reminders";
import { dayHeading, detailsPath, episodeCode, groupByDate } from "../components/tracker/trackerDates";
import "../styles/feature-calendar.css";

const PAGE_SIZE = 120;
const TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "episode", label: "Episodes" },
];

function isEpisodeEvent(event) {
  return event.mediaType === "tv" && Boolean(event.season) && Boolean(event.episode);
}

function parseEpisodeKey(key) {
  const match = /^S(\d+)E(\d+)$/.exec(String(key || ""));
  return match ? { season: Number(match[1]), episode: Number(match[2]) } : null;
}

function formatTime(at) {
  const date = new Date(Number(at) || 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function PosterThumb({ src, to, className = "cvcal-poster" }) {
  return (
    <Link to={to} className={className} tabIndex={-1} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" /> : <span className="cvcal-poster-empty" />}
    </Link>
  );
}

export default function HistoryPage() {
  const { watchLog, history, unmarkWatched, markWatched, setEpisodesWatched } = useLibrary();
  const { showToast } = useToast();
  const [typeFilter, setTypeFilter] = useState("all");
  const [text, setText] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const today = todayIso();

  const sortedLog = useMemo(
    () => [...(watchLog || [])].filter((e) => e && e.key).sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0)),
    [watchLog]
  );

  const summary = useMemo(() => {
    const titles = new Set();
    let episodes = 0;
    let minutes = 0;
    for (const event of sortedLog) {
      titles.add(`${event.mediaType}:${event.id}`);
      if (isEpisodeEvent(event)) episodes += 1;
      minutes += Number(event.minutes) || 0;
    }
    return { titles: titles.size, episodes, hours: Math.round(minutes / 60) };
  }, [sortedLog]);

  const filteredLog = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return sortedLog.filter((event) => {
      if (typeFilter === "movie" && event.mediaType === "tv") return false;
      if (typeFilter === "episode" && !isEpisodeEvent(event)) return false;
      if (needle && !String(event.title || "").toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [sortedLog, typeFilter, text]);

  const groups = useMemo(
    () => groupByDate(filteredLog.slice(0, visibleCount), (e) => todayIso(new Date(Number(e.at) || 0)), { descending: true }),
    [filteredLog, visibleCount]
  );

  const continueWatching = useMemo(
    () =>
      (history || []).filter((item) => {
        const pct = Number(item.progressPercent) || 0;
        return pct > 0 && pct < 95 && !item.removedFromContinue;
      }),
    [history]
  );

  const showProgress = useMemo(
    () =>
      (history || [])
        .filter((item) => (item.mediaType === "tv" || item.isTV) && Array.isArray(item.watchedEpisodes) && item.watchedEpisodes.length > 0)
        .map((item) => {
          const parsed = item.watchedEpisodes.map(parseEpisodeKey).filter(Boolean);
          const last = parsed.reduce(
            (best, ep) => (!best || ep.season > best.season || (ep.season === best.season && ep.episode > best.episode) ? ep : best),
            null
          );
          return { item, count: item.watchedEpisodes.length, last };
        }),
    [history]
  );

  const handleRemove = (event) => {
    const media = { id: event.id, title: event.title, poster: event.poster, genres: event.genres, mediaType: event.mediaType };
    if (isEpisodeEvent(event)) {
      const episode = { season: event.season, episode: event.episode, runtime: event.minutes };
      // Explicit "unwatched" (instead of a toggle) so a log entry without a matching watched flag can't be re-added
      setEpisodesWatched({ ...media, mediaType: "tv" }, [episode], false);
      showToast(`Removed ${event.title} ${episodeCode(event.season, event.episode)} from history`, {
        type: "info",
        onUndo: () => setEpisodesWatched({ ...media, mediaType: "tv" }, [episode], true),
      });
    } else {
      unmarkWatched(event.id);
      showToast(`Removed ${event.title} from history`, {
        type: "info",
        onUndo: () => markWatched({ ...media, runtime: event.minutes }),
      });
    }
  };

  const isEmpty = sortedLog.length === 0 && continueWatching.length === 0 && showProgress.length === 0;

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <HistoryIcon size={13} /> Watch history
            </span>
            <h1 className="cvf-title">Everything you&apos;ve watched</h1>
            <p className="cvf-sub">
              {summary.titles} {summary.titles === 1 ? "title" : "titles"} · {summary.episodes}{" "}
              {summary.episodes === 1 ? "episode" : "episodes"} · {summary.hours}{" "}
              {summary.hours === 1 ? "hour" : "hours"}
            </p>
          </div>
        </header>

        {isEmpty ? (
          <div className="cvf-empty">
            <HistoryIcon size={36} aria-hidden="true" />
            <p>Nothing here yet. Mark titles as watched from any title page, or play something.</p>
            <Link to="/search" className="cvf-btn cvf-btn-primary">
              Find something to watch
            </Link>
          </div>
        ) : (
          <>
            {continueWatching.length > 0 && (
              <section className="cvf-section" aria-labelledby="cvh-continue">
                <h2 id="cvh-continue" className="cvf-section-title">
                  Continue watching
                </h2>
                <ul className="cvh-strip">
                  {continueWatching.map((item) => {
                    const isTv = item.mediaType === "tv" || item.isTV;
                    const to = detailsPath(item.tmdbId || item.id, isTv ? "tv" : "movie");
                    return (
                      <li key={`cw-${item.id}`} className="cvh-strip-item">
                        <Link to={to} className="cvh-strip-link">
                          <span className="cvf-poster-tile">
                            {item.poster ? <img src={item.poster} alt="" loading="lazy" /> : null}
                            <PlayCircle size={34} className="cvh-strip-play" aria-hidden="true" />
                          </span>
                          <span className="cvf-poster-caption">{item.title}</span>
                          <span className="cvf-poster-meta">
                            {isTv ? `${episodeCode(item.season, item.episode)} · ` : ""}
                            {Math.round(Number(item.progressPercent) || 0)}% watched
                          </span>
                          <span className="cvf-progress" aria-hidden="true">
                            <span style={{ width: `${Math.round(Number(item.progressPercent) || 0)}%` }} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {showProgress.length > 0 && (
              <section className="cvf-section" aria-labelledby="cvh-shows">
                <h2 id="cvh-shows" className="cvf-section-title">
                  Show progress
                </h2>
                <ul className="cvcal-list cvh-progress-list">
                  {showProgress.map(({ item, count, last }) => {
                    const to = detailsPath(item.tmdbId || item.id, "tv");
                    return (
                      <li key={`sp-${item.id}`} className="cvcal-row">
                        <PosterThumb src={item.poster} to={to} />
                        <div className="cvcal-row-body">
                          <Link to={to} className="cvcal-row-title">
                            {item.title}
                          </Link>
                          <span className="cvcal-row-meta">
                            <ListChecks size={13} />
                            {count} {count === 1 ? "episode" : "episodes"} watched
                            {last ? ` · last ${episodeCode(last.season, last.episode)}` : ""}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            <section className="cvf-section" aria-labelledby="cvh-log">
              <h2 id="cvh-log" className="cvf-section-title">
                Watched
              </h2>
              <div className="cvh-toolbar">
                <div className="cvf-row" role="group" aria-label="Filter by type">
                  {TYPE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="cvf-chip"
                      aria-pressed={typeFilter === f.id}
                      onClick={() => {
                        setTypeFilter(f.id);
                        setVisibleCount(PAGE_SIZE);
                      }}
                    >
                      {f.id === "movie" ? <Film size={13} /> : f.id === "episode" ? <Tv size={13} /> : null}
                      {f.label}
                    </button>
                  ))}
                </div>
                <label className="cvh-search">
                  <Search size={15} aria-hidden="true" />
                  <span className="cvf-visually-hidden">Filter history by title</span>
                  <input
                    type="search"
                    className="cvf-input"
                    placeholder="Filter by title"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setVisibleCount(PAGE_SIZE);
                    }}
                  />
                </label>
              </div>

              {filteredLog.length === 0 ? (
                <div className="cvf-empty">
                  {sortedLog.length === 0
                    ? "No watched titles yet. Mark titles as watched from any title page, or play something."
                    : "Nothing in your history matches this filter."}
                </div>
              ) : (
                <>
                  {groups.map((group) => (
                    <section key={group.date} className="cvcal-day" aria-label={dayHeading(group.date, today)}>
                      <h3 className={`cvcal-day-heading ${group.date === today ? "is-today" : ""}`}>
                        {dayHeading(group.date, today)}
                      </h3>
                      <ul className="cvcal-list">
                        {group.items.map((event) => {
                          const to = detailsPath(event.id, event.mediaType);
                          const code = isEpisodeEvent(event) ? episodeCode(event.season, event.episode) : "";
                          return (
                            <li key={event.key} className="cvcal-row">
                              <PosterThumb src={event.poster} to={to} />
                              <div className="cvcal-row-body">
                                <Link to={to} className="cvcal-row-title">
                                  {event.title}
                                </Link>
                                <span className="cvcal-row-meta">
                                  {event.mediaType === "tv" ? <Tv size={13} /> : <Film size={13} />}
                                  {code ? `${code} · ` : "Movie · "}
                                  <Clock size={12} aria-hidden="true" />
                                  {formatTime(event.at)}
                                </span>
                              </div>
                              <div className="cvcal-row-actions">
                                <button
                                  type="button"
                                  className="cvf-btn cvf-btn-sm cvf-btn-icon"
                                  aria-label={`Remove ${event.title}${code ? ` ${code}` : ""} from history`}
                                  title="Remove from history"
                                  onClick={() => handleRemove(event)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                  {filteredLog.length > visibleCount && (
                    <div className="cvh-more">
                      <button type="button" className="cvf-btn" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                        Show more ({filteredLog.length - visibleCount} left)
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
