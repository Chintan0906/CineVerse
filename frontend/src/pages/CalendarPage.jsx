import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, BellRing, CalendarDays, Film, Info, Trash2, Tv } from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useLibrary } from "../hooks/useLibrary";
import { usePreferences, applyDiscoverSafety } from "../hooks/usePreferences";
import { useToast } from "../context/ToastContext";
import { tmdbGet, tmdbImage, mapLimit } from "../services/tmdbClient";
import { requestNotificationPermission, notificationPermission, todayIso } from "../utils/reminders";
import { addDaysIso, dayHeading, detailsPath, episodeCode, groupByDate } from "../components/tracker/trackerDates";
import "../styles/feature-calendar.css";

const FOLLOW_LIMIT = 30;
const UPCOMING_DAYS = 90;
const TABS = [
  { id: "shows", label: "Your shows", icon: Tv },
  { id: "upcoming", label: "Coming to cinemas & streaming", icon: Film },
  { id: "reminders", label: "My reminders", icon: Bell },
];

function isTvItem(item) {
  return item?.mediaType === "tv" || Boolean(item?.isTV);
}

function whatsComing(entry) {
  if (entry.kind === "tba") return "Returning, date not announced";
  if (entry.kind === "episode") {
    const code = episodeCode(entry.season, entry.episode) || "New episode";
    return entry.episodeName ? `${code} “${entry.episodeName}”` : code;
  }
  return entry.mediaType === "tv" ? "Series premiere" : "In cinemas";
}

function ReleaseRow({ entry, reminderOn, onToggleReminder, onRemove }) {
  const href = detailsPath(entry.id, entry.mediaType);
  return (
    <li className="cvcal-row">
      <Link to={href} className="cvcal-poster" tabIndex={-1} aria-hidden="true">
        {entry.poster ? <img src={entry.poster} alt="" loading="lazy" /> : <span className="cvcal-poster-empty" />}
      </Link>
      <div className="cvcal-row-body">
        <Link to={href} className="cvcal-row-title">
          {entry.title}
        </Link>
        <span className="cvcal-row-meta">
          {entry.mediaType === "tv" ? <Tv size={13} /> : <Film size={13} />}
          {whatsComing(entry)}
        </span>
      </div>
      <div className="cvcal-row-actions">
        {onToggleReminder && (
          <button
            type="button"
            className={`cvf-btn cvf-btn-sm ${reminderOn ? "cvf-btn-primary" : ""}`}
            aria-pressed={reminderOn}
            onClick={() => onToggleReminder(entry)}
          >
            {reminderOn ? <BellRing size={14} /> : <Bell size={14} />}
            {reminderOn ? "Reminder set" : "Notify me"}
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            className="cvf-btn cvf-btn-sm cvf-btn-icon"
            aria-label={`Remove reminder for ${entry.title}`}
            title="Remove reminder"
            onClick={() => onRemove(entry)}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  );
}

function DateGroups({ groups, today, renderRow }) {
  return groups.map((group) => (
    <section key={group.date} className="cvcal-day" aria-label={dayHeading(group.date, today)}>
      <h3 className={`cvcal-day-heading ${group.date === today ? "is-today" : ""}`}>
        {dayHeading(group.date, today)}
      </h3>
      <ul className="cvcal-list">{group.items.map(renderRow)}</ul>
    </section>
  ));
}

function LoadingRows() {
  return (
    <div className="cvcal-loading" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="cvf-skeleton cvcal-skeleton" />
      ))}
    </div>
  );
}

export default function CalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some((t) => t.id === searchParams.get("tab")) ? searchParams.get("tab") : "shows";
  const [tab, setTab] = useState(initialTab);
  const [myLanguagesOnly, setMyLanguagesOnly] = useState(false);
  const [upcomingKind, setUpcomingKind] = useState("all");

  const { watchlist, history, reminders, toggleReminder, hasReminder } = useLibrary();
  const { preferences, activeProfile } = usePreferences();
  const { showToast } = useToast();
  const today = todayIso();

  const selectTab = (id) => {
    setTab(id);
    setSearchParams(id === "shows" ? {} : { tab: id }, { replace: true });
  };

  /* ---------- Your shows ---------- */
  const followedShows = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const item of [...(watchlist || []), ...(history || []), ...(reminders || [])]) {
      if (!isTvItem(item)) continue;
      const id = String(item.tmdbId || item.id || "");
      if (!/^\d+$/.test(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, title: item.title || item.name || "Untitled", poster: item.poster || "" });
      if (out.length >= FOLLOW_LIMIT) break;
    }
    return out;
  }, [watchlist, history, reminders]);
  const followKey = followedShows.map((s) => s.id).join(",");

  const [showsState, setShowsState] = useState({ key: "", dated: [], returning: [] });
  const showsLoading = followKey !== "" && showsState.key !== followKey;

  useEffect(() => {
    if (!followKey) return undefined;
    const controller = new AbortController();
    const shows = followedShows;
    mapLimit(shows, 4, (show) => tmdbGet(`tv/${show.id}`, {}, { signal: controller.signal })).then((results) => {
      if (controller.signal.aborted) return;
      const dated = [];
      const returning = [];
      results.forEach((data, index) => {
        if (!data) return;
        const base = shows[index];
        const entry = {
          id: base.id,
          mediaType: "tv",
          title: data.name || base.title,
          poster: data.poster_path ? tmdbImage(data.poster_path, "w185") : base.poster,
        };
        const next = data.next_episode_to_air;
        if (next?.air_date) {
          dated.push({
            ...entry,
            kind: "episode",
            date: String(next.air_date).slice(0, 10),
            season: next.season_number,
            episode: next.episode_number,
            episodeName: next.name || "",
          });
        } else if (data.status === "Returning Series") {
          returning.push(entry);
        }
      });
      setShowsState({ key: followKey, dated, returning });
    });
    return () => controller.abort();
    // followedShows is derived from followKey's ids; refetch only when the set of shows changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followKey]);

  /* ---------- Coming to cinemas & streaming ---------- */
  const languages = Array.isArray(preferences.languages) ? preferences.languages : [];
  const langFilter = myLanguagesOnly && languages.length > 0 ? languages.join("|") : "";
  const region = preferences.region || "IN";
  const upcomingKey = `${today}:${region}:${langFilter}:${activeProfile?.id || ""}:${activeProfile?.kids ? 1 : 0}`;
  const [upcomingState, setUpcomingState] = useState({ key: "", items: [], error: "" });
  const upcomingLoading = tab === "upcoming" && upcomingState.key !== upcomingKey;

  useEffect(() => {
    if (tab !== "upcoming") return undefined;
    const controller = new AbortController();
    const end = addDaysIso(today, UPCOMING_DAYS);
    const movieParams = applyDiscoverSafety(
      {
        "primary_release_date.gte": today,
        "primary_release_date.lte": end,
        region,
        with_release_type: "2|3|4",
        sort_by: "popularity.desc",
        with_original_language: langFilter || undefined,
      },
      "movie"
    );
    const tvParams = applyDiscoverSafety(
      {
        "first_air_date.gte": today,
        "first_air_date.lte": end,
        sort_by: "popularity.desc",
        with_original_language: langFilter || undefined,
      },
      "tv"
    );
    const opts = { signal: controller.signal };
    Promise.allSettled([
      tmdbGet("discover/movie", { ...movieParams, page: 1 }, opts),
      tmdbGet("discover/movie", { ...movieParams, page: 2 }, opts),
      tmdbGet("discover/tv", { ...tvParams, page: 1 }, opts),
    ]).then((settled) => {
      if (controller.signal.aborted) return;
      const seen = new Set();
      const items = [];
      settled.forEach((result, index) => {
        if (result.status !== "fulfilled") return;
        const isTv = index === 2;
        for (const raw of result.value?.results || []) {
          const date = String((isTv ? raw.first_air_date : raw.release_date) || "").slice(0, 10);
          if (!raw?.id || !date || date < today) continue;
          const key = `${isTv ? "tv" : "movie"}:${raw.id}`;
          if (seen.has(key)) continue;
          seen.add(key);
          items.push({
            id: String(raw.id),
            mediaType: isTv ? "tv" : "movie",
            title: raw.title || raw.name || "Untitled",
            poster: raw.poster_path ? tmdbImage(raw.poster_path, "w185") : "",
            kind: "release",
            date,
          });
        }
      });
      const failed = settled.every((r) => r.status !== "fulfilled");
      setUpcomingState({
        key: upcomingKey,
        items,
        error: failed ? "Couldn't load upcoming releases right now. Try again in a moment." : "",
      });
    });
    return () => controller.abort();
  }, [tab, today, region, langFilter, upcomingKey]);

  /* ---------- Reminder toggle ---------- */
  const handleToggleReminder = async (entry) => {
    const added = toggleReminder({
      id: entry.id,
      mediaType: entry.mediaType,
      title: entry.title,
      poster: entry.poster,
      date: entry.date,
      kind: entry.kind === "episode" ? "episode" : "release",
      season: entry.season,
      episode: entry.episode,
      episodeName: entry.episodeName,
    });
    if (!added) {
      showToast(`Reminder removed for ${entry.title}`, { type: "info" });
      return;
    }
    const permission =
      notificationPermission() === "default" ? await requestNotificationPermission() : notificationPermission();
    showToast(
      permission === "granted" ? "We'll notify you on release day" : "We'll remind you here when you open CineVerse",
      { type: "success" }
    );
  };

  const handleRemoveReminder = (reminder) => {
    toggleReminder(reminder);
    showToast(`Reminder removed for ${reminder.title}`, {
      type: "info",
      onUndo: () => toggleReminder(reminder),
    });
  };

  const renderReminderRow = (entry) => (
    <ReleaseRow
      key={`${entry.mediaType}:${entry.id}:${entry.kind}:${entry.date}`}
      entry={entry}
      reminderOn={hasReminder(entry.id, entry.kind === "episode" ? "episode" : "release", entry.date)}
      onToggleReminder={handleToggleReminder}
    />
  );

  const showGroups = useMemo(() => groupByDate(showsState.dated, (e) => e.date), [showsState.dated]);
  const upcomingGroups = useMemo(
    () =>
      groupByDate(
        upcomingState.items.filter((e) => upcomingKind === "all" || e.mediaType === upcomingKind),
        (e) => e.date
      ),
    [upcomingState.items, upcomingKind]
  );
  const reminderGroups = useMemo(() => groupByDate(reminders, (r) => r.date), [reminders]);

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <CalendarDays size={13} /> Release calendar
            </span>
            <h1 className="cvf-title">What&apos;s coming up</h1>
            <p className="cvf-sub">
              New episodes of the shows you follow, upcoming films and series premieres, and the reminders you&apos;ve
              set.
            </p>
          </div>
        </header>

        <div className="cvcal-tabs" role="tablist" aria-label="Calendar sections">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`cvcal-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`cvcal-panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className="cvf-chip"
                onClick={() => selectTab(t.id)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  const index = TABS.findIndex((x) => x.id === tab);
                  const next = TABS[(index + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                  selectTab(next.id);
                  document.getElementById(`cvcal-tab-${next.id}`)?.focus();
                }}
              >
                <Icon size={14} />
                {t.label}
                {t.id === "reminders" && reminders.length > 0 && (
                  <span className="cvf-badge cvf-badge-accent">{reminders.length}</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="cvcal-note">
          <Info size={14} aria-hidden="true" />
          Reminders fire while CineVerse is open in a tab, or the next time you open it. Allow notifications to get a
          system alert as well.
        </p>

        <div
          role="tabpanel"
          id={`cvcal-panel-${tab}`}
          aria-labelledby={`cvcal-tab-${tab}`}
          className="cvcal-panel"
        >
          {tab === "shows" && (
            <>
              {followedShows.length === 0 ? (
                <div className="cvf-empty">
                  <Tv size={32} aria-hidden="true" />
                  <p>
                    Follow a series to see its next episodes here. Add shows to your watchlist, mark episodes watched or
                    play something.
                  </p>
                  <Link to="/search?ft=tv&filters=1" className="cvf-btn cvf-btn-primary">
                    Find series
                  </Link>
                </div>
              ) : showsLoading ? (
                <LoadingRows />
              ) : (
                <>
                  {showGroups.length > 0 ? (
                    <DateGroups groups={showGroups} today={today} renderRow={renderReminderRow} />
                  ) : (
                    <div className="cvf-empty">No upcoming episodes are scheduled for the shows you follow.</div>
                  )}
                  {showsState.returning.length > 0 && (
                    <section className="cvcal-day">
                      <h3 className="cvcal-day-heading">Returning, date not announced</h3>
                      <ul className="cvcal-list">
                        {showsState.returning.map((entry) => (
                          <ReleaseRow key={`ret-${entry.id}`} entry={{ ...entry, kind: "tba" }} />
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}
            </>
          )}

          {tab === "upcoming" && (
            <>
              <div className="cvf-row cvcal-filters">
                {[
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "Series premieres" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="cvf-chip"
                    aria-pressed={upcomingKind === opt.id}
                    onClick={() => setUpcomingKind(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
                {languages.length > 0 ? (
                  <button
                    type="button"
                    className="cvf-chip"
                    aria-pressed={myLanguagesOnly}
                    onClick={() => setMyLanguagesOnly((v) => !v)}
                  >
                    My languages only
                  </button>
                ) : (
                  <Link to="/settings" className="cvcal-settings-link">
                    Set your languages in Settings
                  </Link>
                )}
              </div>
              {upcomingLoading ? (
                <LoadingRows />
              ) : upcomingGroups.length > 0 ? (
                <DateGroups groups={upcomingGroups} today={today} renderRow={renderReminderRow} />
              ) : (
                <div className="cvf-empty">
                  {upcomingState.error || "Nothing scheduled in the next 90 days for these settings."}
                </div>
              )}
            </>
          )}

          {tab === "reminders" &&
            (reminderGroups.length > 0 ? (
              <DateGroups
                groups={reminderGroups}
                today={today}
                renderRow={(r) => <ReleaseRow key={r.key} entry={r} onRemove={handleRemoveReminder} />}
              />
            ) : (
              <div className="cvf-empty">
                <Bell size={32} aria-hidden="true" />
                <p>No reminders yet. Tap “Notify me” on an upcoming episode or release.</p>
              </div>
            ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
