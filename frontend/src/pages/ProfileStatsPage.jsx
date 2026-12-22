import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, ChevronLeft, ChevronRight, Share2, Sparkles, Star } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { usePreferences } from "../hooks/usePreferences";
import { useToast } from "../context/ToastContext";
import { shareWithToast, titleHref } from "../components/social/socialUtils";
import "../styles/feature-social.css";

const MONTH_NAMES = Array.from({ length: 12 }, (_, m) =>
  new Date(2000, m, 1).toLocaleString([], { month: "long" })
);

let languageNames = null;
function languageLabel(code) {
  if (!code) return "Unknown";
  try {
    languageNames = languageNames || new Intl.DisplayNames([navigator.language || "en"], { type: "language" });
    return languageNames.of(code) || code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

function formatHours(minutes) {
  const hours = minutes / 60;
  return hours >= 10 ? Math.round(hours).toLocaleString() : hours.toFixed(1).replace(/\.0$/, "");
}

function countBy(events, keysOf) {
  const map = new Map();
  for (const e of events) {
    for (const key of keysOf(e)) {
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/** Aggregate stats for a set of watch log events (keys are already unique). */
function summarize(events) {
  let minutes = 0;
  let movies = 0;
  let episodes = 0;
  const showEpisodes = new Map();
  for (const e of events) {
    minutes += Number(e.minutes) || 0;
    if (e.mediaType === "tv") {
      if (e.season && e.episode) episodes += 1;
      const entry = showEpisodes.get(e.id) || { id: e.id, title: e.title, poster: e.poster, count: 0 };
      entry.count += 1;
      showEpisodes.set(e.id, entry);
    } else {
      movies += 1;
    }
  }
  const shows = [...showEpisodes.values()].sort((a, b) => b.count - a.count);
  return {
    minutes,
    movies,
    episodes,
    shows,
    genres: countBy(events, (e) => (Array.isArray(e.genres) ? e.genres.filter((g) => g && g !== "Cinema") : [])),
    languages: countBy(events, (e) => [e.originalLanguage]),
  };
}

function BarList({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ul className="cvs-bars" aria-label={label}>
      {rows.map(([name, count]) => (
        <li key={name} className="cvs-bar-row">
          <span className="cvs-bar-name">{name}</span>
          <span className="cvs-bar-track" aria-hidden="true">
            <span style={{ width: `${(count / max) * 100}%` }} />
          </span>
          <span className="cvs-bar-value">
            {count}
            <span className="cvf-visually-hidden"> {count === 1 ? "title" : "titles"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function ProfileStatsPage() {
  const { watchLog, ratings, followedActors, lists, watchlist } = useLibrary();
  const { activeProfile } = usePreferences();
  const { showToast } = useToast();
  const [today] = useState(() => new Date());
  const [pickedYear, setPickedYear] = useState(null);
  const [storyIndex, setStoryIndex] = useState(0);

  const events = useMemo(() => (Array.isArray(watchLog) ? watchLog.filter((e) => e && e.key) : []), [watchLog]);
  const overall = useMemo(() => summarize(events), [events]);

  const ratingRows = useMemo(
    () =>
      Object.entries(ratings || {})
        .map(([id, r]) => ({ id, ...r }))
        .filter((r) => Number(r.score) > 0),
    [ratings]
  );
  const avgRating = ratingRows.length
    ? (ratingRows.reduce((s, r) => s + Number(r.score), 0) / ratingRows.length).toFixed(1)
    : "–";
  const topRated = useMemo(
    () =>
      ratingRows
        .filter((r) => Number(r.score) >= 4)
        .sort((a, b) => b.score - a.score || (b.ratedAt || 0) - (a.ratedAt || 0))
        .slice(0, 8),
    [ratingRows]
  );

  const monthly = useMemo(() => {
    const months = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString([], { month: "short" }), year: d.getFullYear(), month: d.getMonth(), minutes: 0, titles: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    for (const e of events) {
      const d = new Date(e.at);
      const bucket = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (bucket) {
        bucket.minutes += Number(e.minutes) || 0;
        bucket.titles += 1;
      }
    }
    return months;
  }, [events, today]);
  const maxMonthMinutes = Math.max(1, ...monthly.map((m) => m.minutes));

  // ----- Wrapped -----
  const years = useMemo(() => {
    const set = new Set(events.map((e) => new Date(e.at).getFullYear()).filter((y) => Number.isFinite(y)));
    return [...set].sort((a, b) => b - a);
  }, [events]);
  const defaultYear = years.includes(today.getFullYear()) ? today.getFullYear() : years[0];
  const year = years.includes(pickedYear) ? pickedYear : defaultYear;

  const stories = useMemo(() => {
    if (!year) return [];
    const yearEvents = events.filter((e) => new Date(e.at).getFullYear() === year);
    const s = summarize(yearEvents);
    const monthCounts = Array(12).fill(0);
    for (const e of yearEvents) monthCounts[new Date(e.at).getMonth()] += Number(e.minutes) || 0;
    const bestMonth = monthCounts.indexOf(Math.max(...monthCounts));
    const binged = s.shows.filter((show) => show.count >= 3);
    const ratedThisYear = ratingRows
      .filter((r) => r.ratedAt && new Date(r.ratedAt).getFullYear() === year)
      .sort((a, b) => b.score - a.score || (b.ratedAt || 0) - (a.ratedAt || 0));
    const distinctTitles = new Set(yearEvents.map((e) => e.id)).size;

    const cards = [
      {
        id: "hours",
        kicker: `${year} in hours`,
        big: `You watched ${formatHours(s.minutes)} hours`,
        detail: `${s.movies} ${s.movies === 1 ? "movie" : "movies"} and ${s.episodes} ${s.episodes === 1 ? "episode" : "episodes"} across ${distinctTitles} ${distinctTitles === 1 ? "title" : "titles"}.`,
      },
    ];
    if (s.genres.length) {
      cards.push({
        id: "genre",
        kicker: "Your taste",
        big: `Your top genre was ${s.genres[0][0]}`,
        detail: s.genres.length > 1 ? `Followed by ${s.genres.slice(1, 3).map((g) => g[0]).join(" and ")}.` : "You know what you like.",
      });
    }
    cards.push({
      id: "month",
      kicker: "Peak season",
      big: `Your biggest month was ${MONTH_NAMES[bestMonth]}`,
      detail: `${formatHours(monthCounts[bestMonth])} hours of watching that month.`,
    });
    cards.push({
      id: "binge",
      kicker: "Binge report",
      big: binged.length ? `You binged ${binged.length} ${binged.length === 1 ? "show" : "shows"}` : `You watched ${s.shows.length} ${s.shows.length === 1 ? "show" : "shows"}`,
      detail: s.shows[0]
        ? `Most-watched: ${s.shows[0].title} (${s.shows[0].count} ${s.shows[0].count === 1 ? "episode" : "episodes"}).`
        : "A movie person through and through.",
      poster: s.shows[0]?.poster,
    });
    if (ratedThisYear[0]) {
      cards.push({
        id: "top",
        kicker: "Your #1 title",
        big: ratedThisYear[0].title || "Your favourite",
        detail: `You rated it ${ratedThisYear[0].score}/5${ratedThisYear[0].review ? `: “${ratedThisYear[0].review.slice(0, 120)}”` : "."}`,
        poster: ratedThisYear[0].poster,
      });
    } else {
      const first = [...yearEvents].sort((a, b) => a.at - b.at)[0];
      if (first) {
        cards.push({
          id: "first",
          kicker: "Where it started",
          big: `Your first watch was ${first.title}`,
          detail: `On ${new Date(first.at).toLocaleDateString([], { month: "long", day: "numeric" })}.`,
          poster: first.poster,
        });
      }
    }
    if (s.languages.length) {
      cards.push({
        id: "lang",
        kicker: "Around the world",
        big: s.languages.length > 1 ? `You watched in ${s.languages.length} languages` : `All in ${languageLabel(s.languages[0][0])}`,
        detail: `Mostly ${languageLabel(s.languages[0][0])}.`,
      });
    }
    return cards;
  }, [events, year, ratingRows]);

  const safeIndex = Math.min(storyIndex, Math.max(0, stories.length - 1));
  const story = stories[safeIndex];
  const goStory = (delta) => setStoryIndex(Math.max(0, Math.min(stories.length - 1, safeIndex + delta)));

  const handleStoryKey = (event) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goStory(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goStory(-1);
    }
  };

  const handleShareWrapped = () => {
    const text = [`My ${year} CineVerse Wrapped:`, ...stories.map((c) => `• ${c.big}`)].join("\n");
    shareWithToast(showToast, { title: `My ${year} CineVerse Wrapped`, text, url: window.location.origin });
  };

  const profileName = activeProfile?.name || "You";
  const savedCount = (watchlist || []).length;
  const tiles = [
    { label: "Hours watched", value: formatHours(overall.minutes) },
    { label: "Movies", value: overall.movies },
    { label: "Episodes", value: overall.episodes },
    { label: "Shows", value: overall.shows.length },
    { label: "Titles rated", value: ratingRows.length },
    { label: "Average rating", value: avgRating === "–" ? avgRating : `${avgRating}★` },
    { label: "Lists · saved", value: `${(lists || []).length} · ${savedCount}` },
  ];

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header cvs-profile-header">
          <div className="cvs-profile-id">
            <span
              className="cvf-avatar cvs-profile-avatar"
              style={{ background: activeProfile?.color || "var(--cvf-accent)" }}
              aria-hidden="true"
            >
              {profileName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <span className="cvf-eyebrow">
                <BarChart3 size={14} aria-hidden="true" /> Your stats
              </span>
              <h1 className="cvf-title">
                {profileName}
                {activeProfile?.kids && <span className="cvf-badge cvf-badge-accent cvs-kids">Kids profile</span>}
              </h1>
            </div>
          </div>
          <Link to="/settings" className="cvf-btn">
            Edit profiles
          </Link>
        </header>

        {events.length === 0 ? (
          <div className="cvf-empty">
            <Sparkles size={32} aria-hidden="true" />
            <h2 className="cvf-section-title">No stats yet</h2>
            <p>
              Your stats and Wrapped appear once you mark titles as watched or watch them on CineVerse. Episodes you
              finish and movies you mark watched are counted here.
            </p>
            <div className="cvf-row cvs-center">
              <Link to="/history" className="cvf-btn">
                Open history
              </Link>
              <Link to="/" className="cvf-btn cvf-btn-primary">
                Find something to watch
              </Link>
            </div>
          </div>
        ) : (
          <>
            <ul className="cvs-stat-tiles" aria-label="Viewing totals">
              {tiles.map((t) => (
                <li key={t.label} className="cvf-card cvs-stat-tile">
                  <span className="cvs-stat-value">{t.value}</span>
                  <span className="cvs-stat-label">{t.label}</span>
                </li>
              ))}
            </ul>

            <section className="cvf-section cvs-wrapped" aria-labelledby="wrapped-title">
              <div className="cvs-wrapped-head">
                <h2 id="wrapped-title" className="cvf-section-title">
                  <Sparkles size={18} aria-hidden="true" /> Wrapped
                </h2>
                <div className="cvf-row">
                  <label className="cvf-visually-hidden" htmlFor="wrapped-year">
                    Year
                  </label>
                  <select
                    id="wrapped-year"
                    className="cvf-select cvs-year-select"
                    value={year}
                    onChange={(e) => {
                      setPickedYear(Number(e.target.value));
                      setStoryIndex(0);
                    }}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="cvf-btn cvf-btn-sm" onClick={handleShareWrapped}>
                    <Share2 size={14} aria-hidden="true" /> Share my Wrapped
                  </button>
                </div>
              </div>

              {story && (
                <div
                  className="cvs-story-stage"
                  tabIndex={0}
                  role="group"
                  aria-roledescription="carousel"
                  aria-label={`Wrapped ${year}. Use left and right arrow keys to move between cards.`}
                  onKeyDown={handleStoryKey}
                >
                  <article
                    key={`${year}-${story.id}`}
                    className={`cvs-story cvs-story-${safeIndex % 6}`}
                    aria-live="polite"
                    aria-label={`Card ${safeIndex + 1} of ${stories.length}`}
                  >
                    {story.poster && <img className="cvs-story-poster" src={story.poster} alt="" />}
                    <span className="cvs-story-kicker">{story.kicker}</span>
                    <p className="cvs-story-big">{story.big}</p>
                    <p className="cvs-story-detail">{story.detail}</p>
                  </article>
                  <div className="cvs-story-nav">
                    <button
                      type="button"
                      className="cvf-btn cvf-btn-icon"
                      onClick={() => goStory(-1)}
                      disabled={safeIndex === 0}
                      aria-label="Previous card"
                    >
                      <ChevronLeft size={18} aria-hidden="true" />
                    </button>
                    <div className="cvs-story-dots" aria-hidden="true">
                      {stories.map((c, i) => (
                        <span key={c.id} className={i === safeIndex ? "on" : ""} />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="cvf-btn cvf-btn-icon"
                      onClick={() => goStory(1)}
                      disabled={safeIndex >= stories.length - 1}
                      aria-label="Next card"
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </section>

            <div className="cvs-two-col">
              <section className="cvf-section cvf-card" aria-labelledby="top-genres">
                <h2 id="top-genres" className="cvf-section-title">
                  Top genres
                </h2>
                {overall.genres.length ? (
                  <BarList rows={overall.genres.slice(0, 6)} label="Titles watched per genre" />
                ) : (
                  <p className="cvf-poster-meta">No genre data yet.</p>
                )}
              </section>
              <section className="cvf-section cvf-card" aria-labelledby="top-langs">
                <h2 id="top-langs" className="cvf-section-title">
                  Top languages
                </h2>
                {overall.languages.length ? (
                  <BarList
                    rows={overall.languages.slice(0, 6).map(([code, n]) => [languageLabel(code), n])}
                    label="Titles watched per language"
                  />
                ) : (
                  <p className="cvf-poster-meta">Language info appears for titles watched from now on.</p>
                )}
              </section>
            </div>

            <section className="cvf-section cvf-card" aria-labelledby="by-month">
              <h2 id="by-month" className="cvf-section-title">
                Activity, last 12 months
              </h2>
              <div className="cvs-month-chart" aria-hidden="true">
                {monthly.map((m) => (
                  <div key={m.key} className="cvs-month-col" title={`${m.label} ${m.year}: ${formatHours(m.minutes)}h`}>
                    <span className="cvs-month-bar" style={{ height: `${(m.minutes / maxMonthMinutes) * 100}%` }} />
                    <span className="cvs-month-label">{m.label}</span>
                  </div>
                ))}
              </div>
              <table className="cvf-visually-hidden">
                <caption>Watch time per month for the last 12 months</caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col">Hours</th>
                    <th scope="col">Titles and episodes</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((m) => (
                    <tr key={m.key}>
                      <th scope="row">
                        {MONTH_NAMES[m.month]} {m.year}
                      </th>
                      <td>{formatHours(m.minutes)}</td>
                      <td>{m.titles}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        <section className="cvf-section" aria-labelledby="fav-actors">
          <h2 id="fav-actors" className="cvf-section-title">
            Favourite actors
          </h2>
          {(followedActors || []).length ? (
            <ul className="cvs-actor-list">
              {followedActors.map((a) => (
                <li key={a.id}>
                  <Link to={`/actor/${a.id}`} className="cvs-actor">
                    <img src={a.profile} alt="" loading="lazy" />
                    <span>{a.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cvf-empty">
              <p>Follow actors to see them here.</p>
              <Link to="/following" className="cvf-btn cvs-mt-8">
                Find actors to follow
              </Link>
            </div>
          )}
        </section>

        {topRated.length > 0 && (
          <section className="cvf-section" aria-labelledby="top-rated">
            <h2 id="top-rated" className="cvf-section-title">
              Highest rated
            </h2>
            <ul className="cvs-rated-list">
              {topRated.map((r) => (
                <li key={r.id} className="cvf-card cvs-rated">
                  <Link to={titleHref(r.id, r.mediaType)} className="cvs-rated-poster" aria-label={r.title || "Open title"}>
                    {r.poster ? <img src={r.poster} alt="" loading="lazy" /> : <span aria-hidden="true">★</span>}
                  </Link>
                  <div>
                    <strong>{r.title || "Untitled"}</strong>
                    <span className="cvf-poster-meta"> {r.year}</span>
                    <div className="cvs-rated-score" aria-label={`${r.score} out of 5`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={14} aria-hidden="true" fill={i < r.score ? "currentColor" : "none"} />
                      ))}
                    </div>
                    {r.review && (
                      <p className="cvs-review">“{r.review.length > 160 ? `${r.review.slice(0, 160).trim()}…` : r.review}”</p>
                    )}
                  </div>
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
