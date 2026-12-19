import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  ExternalLink,
  Flag,
  Loader2,
  MapPin,
  Play,
  Radio,
  RefreshCw,
  Server,
  Thermometer,
  Tv,
  Wind,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import {
  getF1SeasonSessions,
  getF1SessionWeather,
  getLatestF1Session,
} from "../services/f1Service";
import { F1_STREAMS } from "../data/f1Streams";

const SESSION_FILTERS = [
  { id: "all", label: "All Sessions" },
  { id: "Race", label: "Race" },
  { id: "Qualifying", label: "Qualifying" },
  { id: "Sprint", label: "Sprint" },
  { id: "Practice", label: "Practice" },
];

function formatUtcDateTime(isoString) {
  if (!isoString) return "TBA";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "TBA";
  return date.toLocaleString("en-US", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }) + " UTC";
}

function Formula1Page() {
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sessionFilter, setSessionFilter] = useState("all");
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedIcons, setFailedIcons] = useState({});
  const [activeStreamId, setActiveStreamId] = useState(F1_STREAMS[0].id);
  const [streamStarted, setStreamStarted] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const latest = await getLatestF1Session();
      const targetYear = latest?.year || new Date().getFullYear();
      const seasonList = await getF1SeasonSessions(targetYear);

      let resolvedSessions = seasonList;
      if (resolvedSessions.length === 0 && targetYear > 2023) {
        resolvedSessions = await getF1SeasonSessions(targetYear - 1);
      }
      if (resolvedSessions.length === 0 && latest) {
        resolvedSessions = [latest];
      }

      setSessions(resolvedSessions);

      if (resolvedSessions.length > 0) {
        const latestIdx = latest
          ? resolvedSessions.findIndex((s) => String(s.sessionKey) === String(latest.sessionKey))
          : -1;
        setSelectedIndex(latestIdx >= 0 ? latestIdx : resolvedSessions.length - 1);
      }

      const initialWeather = await getF1SessionWeather("latest");
      setWeather(initialWeather);
    } catch (err) {
      setError(err?.message || "Unable to fetch Formula 1 telemetry from OpenF1 right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = "CineVerse | Formula 1 Live Hub";
    window.scrollTo({ top: 0, behavior: "instant" });
    loadInitialData();
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [loadInitialData]);

  const filteredSessions = useMemo(() => {
    if (sessionFilter === "all") return sessions;
    return sessions.filter((s) =>
      String(s.sessionType || "").toLowerCase().includes(sessionFilter.toLowerCase()) ||
      String(s.sessionName || "").toLowerCase().includes(sessionFilter.toLowerCase())
    );
  }, [sessions, sessionFilter]);

  const activeSession = useMemo(() => {
    if (filteredSessions.length === 0) return null;
    const bounded = Math.min(Math.max(selectedIndex, 0), filteredSessions.length - 1);
    return filteredSessions[bounded];
  }, [filteredSessions, selectedIndex]);

  const boundedIndex = useMemo(() => {
    if (filteredSessions.length === 0) return 0;
    return Math.min(Math.max(selectedIndex, 0), filteredSessions.length - 1);
  }, [filteredSessions, selectedIndex]);

  const activeStream = useMemo(
    () => F1_STREAMS.find((stream) => stream.id === activeStreamId) || F1_STREAMS[0],
    [activeStreamId]
  );

  const handleSelectStream = (streamId) => {
    setActiveStreamId(streamId);
    setStreamStarted(true);
  };

  const handleSelectSession = useCallback(async (nextIndex) => {
    if (filteredSessions.length === 0) return;
    const safeIdx = Math.min(Math.max(nextIndex, 0), filteredSessions.length - 1);
    setSelectedIndex(safeIdx);
    const chosen = filteredSessions[safeIdx];
    if (!chosen?.sessionKey) return;

    setWeatherLoading(true);
    try {
      const nextWeather = await getF1SessionWeather(chosen.sessionKey);
      if (nextWeather) {
        setWeather(nextWeather);
      }
    } catch {
      // Preserve last valid reading if OpenF1 has no weather data for this session.
    } finally {
      setWeatherLoading(false);
    }
  }, [filteredSessions]);

  const handleFilterChange = (nextFilter) => {
    setSessionFilter(nextFilter);
    setSelectedIndex(0);
  };

  const surfaceBadgeClass =
    weather?.surface === "WET"
      ? "f1-surface-badge is-wet"
      : weather?.surface === "DRY"
      ? "f1-surface-badge is-dry"
      : "f1-surface-badge";

  return (
    <div className="app-shell f1-hub-page">
      <Navbar onHome={() => navigate("/")} onSearch={() => navigate("/search")} />

      <main className="f1-hub-main">
        <div className="f1-ambient-glow" aria-hidden="true" />

        <div className="f1-hub-container">
          {/* Top Navigation & Branding Bar */}
          <div className="f1-hub-topbar">
            <div className="f1-hub-topbar-left">
              <button
                type="button"
                className="f1-ghost-btn"
                onClick={() => navigate("/")}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>

              <div className="f1-brand-title">
                <span className="f1-brand-mark">F1</span>
                <div>
                  <h1>Formula 1 Live Hub</h1>
                  <p>Live track telemetry, Grand Prix schedule &amp; official coverage</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="f1-ghost-btn"
              onClick={loadInitialData}
              disabled={loading}
              aria-label="Refresh Formula 1 telemetry"
            >
              <RefreshCw size={15} className={loading ? "f1-spin" : ""} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          {/* Live Track Weather Telemetry Bar */}
          <section className="f1-telemetry-bar" aria-label="Track telemetry">
            <div className="f1-circuit-pill">
              <MapPin size={16} className="f1-accent-icon" aria-hidden="true" />
              <div>
                <span className="f1-circuit-name">
                  {activeSession?.circuit || "Grand Prix Circuit"}
                </span>
                <span className="f1-circuit-country">
                  {activeSession?.country || "FIA Formula 1 World Championship"}
                </span>
              </div>
            </div>

            <div className="f1-metrics-row">
              <div className="f1-metric-item">
                <span className="f1-metric-label">Air</span>
                <div className="f1-metric-value">
                  <Thermometer size={15} className="f1-icon-air" aria-hidden="true" />
                  <strong>{weatherLoading ? "..." : weather?.airTemp ?? "--"}</strong>
                  <span>°C</span>
                </div>
              </div>

              <div className="f1-metric-divider" aria-hidden="true" />

              <div className="f1-metric-item">
                <span className="f1-metric-label">Track</span>
                <div className="f1-metric-value">
                  <Thermometer size={15} className="f1-icon-track" aria-hidden="true" />
                  <strong>{weatherLoading ? "..." : weather?.trackTemp ?? "--"}</strong>
                  <span>°C</span>
                </div>
              </div>

              <div className="f1-metric-divider" aria-hidden="true" />

              <div className="f1-metric-item">
                <span className="f1-metric-label">Humidity</span>
                <div className="f1-metric-value">
                  <Droplets size={15} className="f1-icon-humidity" aria-hidden="true" />
                  <strong>{weatherLoading ? "..." : weather?.humidity ?? "--"}</strong>
                  <span>%</span>
                </div>
              </div>

              <div className="f1-metric-divider" aria-hidden="true" />

              <div className="f1-metric-item">
                <span className="f1-metric-label">Wind</span>
                <div className="f1-metric-value">
                  <Wind size={15} className="f1-icon-wind" aria-hidden="true" />
                  <strong>{weatherLoading ? "..." : weather?.windSpeed ?? "--"}</strong>
                  <span>m/s</span>
                </div>
              </div>

              <div className="f1-metric-divider" aria-hidden="true" />

              <div className="f1-metric-item">
                <span className="f1-metric-label">Surface</span>
                <span className={surfaceBadgeClass}>{weather?.surface || "UNKNOWN"}</span>
              </div>
            </div>
          </section>

          {/* Live Stream Player + Provider Server Switcher */}
          <section className="f1-stream-section" aria-label="Live Formula 1 stream">
            <div className="f1-stream-header">
              <div className="f1-stream-title-wrap">
                <span className="f1-stream-live-dot" aria-hidden="true" />
                <div>
                  <h2>Live Stream</h2>
                  <p>
                    Now streaming via {activeStream.name} · {F1_STREAMS.length} servers available
                  </p>
                </div>
              </div>

              <a
                href={activeStream.url}
                target="_blank"
                rel="noopener noreferrer"
                className="f1-ghost-btn f1-stream-open"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Open {activeStream.name}</span>
              </a>
            </div>

            <div className="f1-stream-frame-wrap">
              {streamStarted ? (
                <iframe
                  key={activeStream.id}
                  className="f1-stream-iframe"
                  src={activeStream.url}
                  title={`Live Stream - ${activeStream.name}`}
                  allow="autoplay *; encrypted-media *; picture-in-picture *; fullscreen *"
                  allowFullScreen={true}
                  referrerPolicy="origin-when-cross-origin"
                />
              ) : (
                <button
                  type="button"
                  className="f1-stream-placeholder"
                  onClick={() => setStreamStarted(true)}
                >
                  <span className="f1-stream-play-icon">
                    <Play size={26} fill="currentColor" aria-hidden="true" />
                  </span>
                  <span className="f1-stream-placeholder-title">Watch Live</span>
                  <span className="f1-stream-placeholder-sub">
                    Stream via {activeStream.name} — pick any of the {F1_STREAMS.length} servers below
                  </span>
                </button>
              )}
            </div>

            <div className="f1-server-grid" role="group" aria-label="Select streaming server">
              {F1_STREAMS.map((stream) => {
                const isActive = stream.id === activeStream.id;
                return (
                  <button
                    key={stream.id}
                    type="button"
                    aria-pressed={isActive}
                    className={`f1-server-chip ${isActive ? "is-active" : ""}`}
                    onClick={() => handleSelectStream(stream.id)}
                  >
                    <Server size={13} aria-hidden="true" />
                    <span>{stream.name}</span>
                  </button>
                );
              })}
            </div>

            <p className="f1-stream-note">
              CineVerse does not host or store any video content. Streams are embedded from
              external providers — if a server is unavailable or blocked, try another server above.
            </p>
          </section>

          {loading ? (
            <div className="f1-state-card" role="status">
              <Loader2 size={28} className="f1-spin" aria-hidden="true" />
              <p>Loading Formula 1 sessions and live track telemetry...</p>
            </div>
          ) : error && sessions.length === 0 ? (
            <div className="f1-state-card is-error">
              <p>{error}</p>
              <button type="button" className="f1-primary-btn" onClick={loadInitialData}>
                Try Again
              </button>
            </div>
          ) : (
            <>
              {/* Active Session Feature Card + Official Watch Links */}
              {activeSession && (
                <section className="f1-featured-grid" aria-label="Selected session details">
                  <article className="f1-session-feature-card">
                    <div className="f1-session-feature-top">
                      <div>
                        <span className="f1-eyebrow">
                          {activeSession.year || ""} Formula 1 Session
                        </span>
                        <h2 className="f1-gp-title">{activeSession.grandPrix}</h2>
                        <div className="f1-gp-meta-row">
                          <span>
                            <MapPin size={14} aria-hidden="true" />
                            {[activeSession.location, activeSession.country].filter(Boolean).join(", ")}
                          </span>
                          <span>
                            <Clock size={14} aria-hidden="true" />
                            {formatUtcDateTime(activeSession.dateStart)}
                          </span>
                        </div>
                      </div>

                      {activeSession.circuitIcon && !failedIcons[activeSession.sessionKey] && (
                        <img
                          src={activeSession.circuitIcon}
                          alt={`${activeSession.circuit} layout`}
                          className="f1-circuit-outline"
                          onError={() =>
                            setFailedIcons((prev) => ({
                              ...prev,
                              [activeSession.sessionKey]: true,
                            }))
                          }
                        />
                      )}
                    </div>

                    <div className="f1-session-tags-row">
                      <span className="f1-session-type-badge">
                        {String(activeSession.sessionName || activeSession.sessionType).toUpperCase()}
                      </span>
                      <span
                        className={`f1-status-pill is-${activeSession.status.toLowerCase()}`}
                      >
                        {activeSession.status === "LIVE" ? (
                          <Radio size={12} aria-hidden="true" />
                        ) : (
                          <Flag size={12} aria-hidden="true" />
                        )}
                        {activeSession.status}
                      </span>
                    </div>

                    <div className="f1-session-window-box">
                      {activeSession.status === "LIVE"
                        ? "Session currently underway"
                        : activeSession.status === "UPCOMING"
                        ? `Starts ${formatUtcDateTime(activeSession.dateStart)}`
                        : `Session ended ${formatUtcDateTime(activeSession.dateEnd || activeSession.dateStart)}`}
                    </div>

                    <div className="f1-pager-row">
                      <button
                        type="button"
                        className="f1-pager-btn"
                        disabled={boundedIndex <= 0}
                        onClick={() => handleSelectSession(boundedIndex - 1)}
                        aria-label="Previous session"
                      >
                        <ChevronLeft size={18} aria-hidden="true" />
                      </button>

                      <span className="f1-pager-label">
                        Session {boundedIndex + 1} / {filteredSessions.length}
                      </span>

                      <button
                        type="button"
                        className="f1-pager-btn"
                        disabled={boundedIndex >= filteredSessions.length - 1}
                        onClick={() => handleSelectSession(boundedIndex + 1)}
                        aria-label="Next session"
                      >
                        <ChevronRight size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </article>

                  <aside className="f1-watch-panel" aria-label="Official Formula 1 coverage">
                    <h3>Official Formula 1 Coverage</h3>
                    <p>
                      Follow live timing, telemetry, official broadcast feeds, and race highlights
                      through authorized Formula 1 channels.
                    </p>

                    <div className="f1-watch-actions">
                      <a
                        href="https://f1tv.formula1.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="f1-primary-btn"
                      >
                        <Tv size={17} aria-hidden="true" />
                        <span>Watch on F1 TV</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>

                      <a
                        href="https://www.formula1.com/en/timing/f1-live"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="f1-secondary-btn"
                      >
                        <Radio size={16} aria-hidden="true" />
                        <span>Official Live Timing</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>

                      <a
                        href="https://www.youtube.com/@Formula1/videos"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="f1-secondary-btn"
                      >
                        <Calendar size={16} aria-hidden="true" />
                        <span>Race Replays &amp; Highlights</span>
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    </div>

                    <span className="f1-data-credit">
                      Session &amp; track weather telemetry powered by OpenF1
                    </span>
                  </aside>
                </section>
              )}

              {/* Filterable Season Schedule */}
              <section className="f1-schedule-section" aria-label="Season sessions">
                <div className="f1-schedule-header">
                  <div>
                    <h2>Season Calendar &amp; Sessions</h2>
                    <p>Select any session to inspect its circuit schedule and track conditions</p>
                  </div>

                  <div className="f1-filter-pills" role="tablist" aria-label="Filter F1 sessions">
                    {SESSION_FILTERS.map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        role="tab"
                        aria-selected={sessionFilter === filter.id}
                        className={`f1-filter-pill ${sessionFilter === filter.id ? "is-active" : ""}`}
                        onClick={() => handleFilterChange(filter.id)}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="f1-schedule-grid">
                  {filteredSessions.map((session, idx) => {
                    const isSelected = activeSession?.sessionKey === session.sessionKey;
                    return (
                      <button
                        key={session.sessionKey}
                        type="button"
                        className={`f1-schedule-card ${isSelected ? "is-selected" : ""}`}
                        onClick={() => {
                          handleSelectSession(idx);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        <div className="f1-schedule-card-top">
                          <span className="f1-schedule-type">{session.sessionName}</span>
                          <span className={`f1-status-pill is-${session.status.toLowerCase()}`}>
                            {session.status}
                          </span>
                        </div>
                        <h3 className="f1-schedule-gp">{session.grandPrix}</h3>
                        <p className="f1-schedule-circuit">
                          {[session.circuit, session.country].filter(Boolean).join(" · ")}
                        </p>
                        <span className="f1-schedule-date">
                          {formatUtcDateTime(session.dateStart)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default Formula1Page;
