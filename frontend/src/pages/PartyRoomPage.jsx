import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clock,
  Crown,
  ExternalLink,
  Loader2,
  Lock,
  PartyPopper,
  RotateCcw,
  Share2,
  Trophy,
  Users,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { useToast } from "../context/ToastContext";
import { apiFetch } from "../services/apiBase";
import {
  readSavedParties,
  readVoter,
  shareWithToast,
  titleHref,
  writeVoter,
} from "../components/social/socialUtils";
import "../styles/feature-social.css";

const REFRESH_MS = 10000;
const HAPPENING_WINDOW_MS = 3 * 60 * 60 * 1000;
const NOT_FOUND_MESSAGE =
  "This party doesn't exist (party links are stored on the server and may be cleared on redeploys).";

function formatCountdown(scheduledAt, now) {
  const diff = scheduledAt - now;
  if (diff <= 0) {
    if (-diff <= HAPPENING_WINDOW_MS) return "Happening now";
    return `Was on ${new Date(scheduledAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`;
  }
  const minutes = Math.floor(diff / 60000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `Starts in ${days}d ${hours}h`;
  if (hours > 0) return `Starts in ${hours}h ${mins}m`;
  return `Starts in ${Math.max(1, mins)}m`;
}

function icsEscape(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function icsDate(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function downloadIcs(party, option, url) {
  const durationMs = 3 * 60 * 60 * 1000;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CineVerse//Watch Party//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:party-${party.id}@cineverse`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(party.scheduledAt)}`,
    `DTEND:${icsDate(party.scheduledAt + durationMs)}`,
    `SUMMARY:${icsEscape(`${party.title} · ${option.title}`)}`,
    `DESCRIPTION:${icsEscape([party.note, `Vote and details: ${url}`].filter(Boolean).join("\n"))}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `${party.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "watch-party"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export default function PartyRoomPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [voter, setVoter] = useState(() => readVoter());
  const [state, setState] = useState({ id: null, party: null, error: null });
  const [now, setNow] = useState(() => Date.now());
  const [busyOption, setBusyOption] = useState(null);
  const [pendingVote, setPendingVote] = useState(null);
  const [nameDraft, setNameDraft] = useState(() => readVoter().name || "");

  const hostKey = useMemo(() => readSavedParties().find((p) => p.id === id)?.hostKey || "", [id]);
  const loading = state.id !== id;
  const party = loading ? null : state.party;
  const error = loading ? null : state.error;

  const load = useCallback(async () => {
    try {
      const data = await apiFetch(`/parties/${encodeURIComponent(id)}?voterId=${encodeURIComponent(voter.id)}`);
      setState({ id, party: data.party, error: null });
    } catch (err) {
      setState((prev) => {
        // Keep showing the last good copy if a background refresh fails
        if (prev.id === id && prev.party && err?.status !== 404) return prev;
        return {
          id,
          party: null,
          error: err?.status === 404 ? NOT_FOUND_MESSAGE : err?.message || "Couldn't load this party.",
        };
      });
    }
  }, [id, voter.id]);

  useEffect(() => {
    load();
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!party?.title) return undefined;
    document.title = `${party.title} | CineVerse watch party`;
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [party?.title]);

  const partyUrl = `${window.location.origin}/party/${id}`;
  const totalVotes = party ? party.options.reduce((sum, o) => sum + (o.votes || 0), 0) : 0;
  const maxVotes = party ? Math.max(1, ...party.options.map((o) => o.votes || 0)) : 1;
  const optionById = useMemo(() => new Map((party?.options || []).map((o) => [o.id, o])), [party]);
  const winner = party?.finalOptionId ? optionById.get(party.finalOptionId) : null;

  const handleInvite = () => {
    shareWithToast(showToast, { title: party?.title || "Watch party", text: "Vote on what we watch", url: partyUrl });
  };

  const submitVote = async (optionId, name) => {
    setBusyOption(optionId);
    try {
      const data = await apiFetch(`/parties/${encodeURIComponent(id)}/vote`, {
        method: "POST",
        body: JSON.stringify({ voterId: voter.id, voterName: name, optionId }),
      });
      setState({ id, party: data.party, error: null });
      showToast(`Voted for ${optionById.get(optionId)?.title || "this title"}`, { type: "success" });
    } catch (err) {
      showToast(err?.status === 409 ? "The host already locked in a pick." : err?.message || "Couldn't save your vote", {
        type: "info",
      });
      if (err?.status === 409) load();
    } finally {
      setBusyOption(null);
    }
  };

  const handleVote = (optionId) => {
    if (!voter.name) {
      setPendingVote(optionId);
      return;
    }
    submitVote(optionId, voter.name);
  };

  const handleNameSubmit = (event) => {
    event.preventDefault();
    const name = nameDraft.trim().slice(0, 40);
    if (!name || !pendingVote) return;
    const next = { ...voter, name };
    writeVoter(next);
    setVoter(next);
    const optionId = pendingVote;
    setPendingVote(null);
    submitVote(optionId, name);
  };

  const finalize = async (optionId) => {
    setBusyOption(optionId || "reopen");
    try {
      const data = await apiFetch(`/parties/${encodeURIComponent(id)}/finalize`, {
        method: "POST",
        body: JSON.stringify({ hostKey, optionId }),
      });
      setState({ id, party: data.party, error: null });
      showToast(optionId ? "Winner locked in" : "Voting reopened", { type: "success" });
    } catch (err) {
      showToast(err?.status === 403 ? "Only the host can do that." : err?.message || "Couldn't update the party", {
        type: "info",
      });
    } finally {
      setBusyOption(null);
    }
  };

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container">
        {loading ? (
          <div aria-busy="true" aria-label="Loading party">
            <div className="cvf-skeleton cvs-skeleton-heading" />
            <div className="cvf-grid cvs-mt-24">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="cvf-skeleton cvs-skeleton-poster" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="cvf-empty cvs-broken">
            <AlertTriangle size={36} aria-hidden="true" />
            <h1 className="cvf-section-title">Party not available</h1>
            <p>{error}</p>
            <Link to="/party" className="cvf-btn cvf-btn-primary">
              Plan a new party
            </Link>
          </div>
        ) : (
          <>
            <header className="cvf-header">
              <div>
                <span className="cvf-eyebrow">
                  <PartyPopper size={14} aria-hidden="true" /> Watch party
                  {hostKey && (
                    <span className="cvf-badge cvf-badge-accent">
                      <Crown size={11} aria-hidden="true" /> You're the host
                    </span>
                  )}
                </span>
                <h1 className="cvf-title">{party.title}</h1>
                <p className="cvf-sub">
                  {party.hostName ? `Hosted by ${party.hostName}` : "Hosted on CineVerse"}
                  {party.scheduledAt
                    ? ` · ${new Date(party.scheduledAt).toLocaleString([], { dateStyle: "full", timeStyle: "short" })}`
                    : ""}
                </p>
                {party.scheduledAt && (
                  <p className="cvs-countdown">
                    <Clock size={15} aria-hidden="true" /> {formatCountdown(party.scheduledAt, now)}
                  </p>
                )}
                {party.note && <p className="cvs-note">{party.note}</p>}
              </div>
              <button type="button" className="cvf-btn cvf-btn-primary cvs-invite" onClick={handleInvite}>
                <Share2 size={16} aria-hidden="true" /> Invite friends
              </button>
            </header>

            {winner && (
              <section className="cvs-winner cvf-card" aria-label="Winning title">
                {winner.poster && <img src={winner.poster} alt="" />}
                <div>
                  <span className="cvf-eyebrow">
                    <Trophy size={14} aria-hidden="true" /> Tonight's pick
                  </span>
                  <h2 className="cvs-winner-title">
                    {winner.title}
                    {winner.year ? <span className="cvf-poster-meta"> ({winner.year})</span> : null}
                  </h2>
                  <div className="cvf-row">
                    <Link to={titleHref(winner.tmdbId, winner.mediaType)} className="cvf-btn cvf-btn-primary">
                      <ExternalLink size={16} aria-hidden="true" /> Open title
                    </Link>
                    {party.scheduledAt && (
                      <button type="button" className="cvf-btn" onClick={() => downloadIcs(party, winner, partyUrl)}>
                        <CalendarPlus size={16} aria-hidden="true" /> Add to calendar
                      </button>
                    )}
                    {hostKey && (
                      <button
                        type="button"
                        className="cvf-btn cvf-btn-ghost"
                        onClick={() => finalize(null)}
                        disabled={Boolean(busyOption)}
                      >
                        <RotateCcw size={16} aria-hidden="true" /> Reopen voting
                      </button>
                    )}
                  </div>
                </div>
              </section>
            )}

            {pendingVote && (
              <form className="cvf-card cvs-name-form" onSubmit={handleNameSubmit}>
                <label className="cvf-label">
                  What should we call you?
                  <input
                    className="cvf-input"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    maxLength={40}
                    placeholder="Your name"
                    autoFocus
                  />
                </label>
                <div className="cvf-row">
                  <button type="submit" className="cvf-btn cvf-btn-primary" disabled={!nameDraft.trim()}>
                    Vote for {optionById.get(pendingVote)?.title || "this title"}
                  </button>
                  <button type="button" className="cvf-btn cvf-btn-ghost" onClick={() => setPendingVote(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <section className="cvf-section" aria-labelledby="party-options">
              <h2 id="party-options" className="cvf-section-title">
                {winner ? "The shortlist" : "Vote on what to watch"}{" "}
                <span className="cvf-poster-meta">
                  {totalVotes} {totalVotes === 1 ? "vote" : "votes"}
                </span>
              </h2>
              <ul className="cvs-option-grid">
                {party.options.map((option) => {
                  const mine = party.myVote === option.id;
                  const isWinner = party.finalOptionId === option.id;
                  const pct = Math.round(((option.votes || 0) / maxVotes) * 100);
                  return (
                    <li
                      key={option.id}
                      className={`cvf-card cvs-option ${mine ? "is-mine" : ""} ${isWinner ? "is-winner" : ""}`}
                    >
                      <Link
                        to={titleHref(option.tmdbId, option.mediaType)}
                        className="cvs-option-poster"
                        aria-label={`Open ${option.title}`}
                      >
                        {option.poster ? (
                          <img src={option.poster} alt="" loading="lazy" />
                        ) : (
                          <span className="cvs-poster-fallback" aria-hidden="true">
                            {option.title.slice(0, 1)}
                          </span>
                        )}
                        {mine && (
                          <span className="cvf-badge cvf-badge-accent cvs-tile-badge">
                            <Check size={12} aria-hidden="true" /> Your vote
                          </span>
                        )}
                        {isWinner && (
                          <span className="cvf-badge cvs-tile-badge cvs-badge-gold">
                            <Trophy size={12} aria-hidden="true" /> Winner
                          </span>
                        )}
                      </Link>
                      <div className="cvf-poster-caption">{option.title}</div>
                      <div className="cvf-poster-meta">
                        {[option.year, option.mediaType === "tv" ? "Series" : "Movie"].filter(Boolean).join(" · ")}
                      </div>
                      <div className="cvs-vote-row">
                        <div
                          className="cvf-progress cvs-vote-bar"
                          role="img"
                          aria-label={`${option.votes || 0} of ${totalVotes} votes`}
                        >
                          <span style={{ width: `${pct}%` }} />
                        </div>
                        <span className="cvs-vote-count">{option.votes || 0}</span>
                      </div>
                      <div className="cvf-row">
                        {!party.finalOptionId && (
                          <button
                            type="button"
                            className={`cvf-btn cvf-btn-sm ${mine ? "cvf-btn-primary" : ""}`}
                            onClick={() => handleVote(option.id)}
                            disabled={Boolean(busyOption) || mine}
                            aria-pressed={mine}
                          >
                            {busyOption === option.id ? (
                              <Loader2 size={14} className="cvs-spin" aria-hidden="true" />
                            ) : mine ? (
                              <Check size={14} aria-hidden="true" />
                            ) : null}
                            {mine ? "Voted" : "Vote"}
                          </button>
                        )}
                        {hostKey && !isWinner && (
                          <button
                            type="button"
                            className="cvf-btn cvf-btn-sm cvf-btn-ghost"
                            onClick={() => finalize(option.id)}
                            disabled={Boolean(busyOption)}
                          >
                            <Lock size={13} aria-hidden="true" /> Lock in winner
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="cvf-section" aria-labelledby="party-voters">
              <h2 id="party-voters" className="cvf-section-title">
                <Users size={18} aria-hidden="true" /> Who voted
              </h2>
              {party.voters.length === 0 ? (
                <p className="cvf-poster-meta">No votes yet. Invite friends to get things started.</p>
              ) : (
                <ul className="cvs-voters">
                  {party.voters.map((v, i) => (
                    <li key={`${v.name}-${i}`}>
                      <span className="cvf-avatar cvs-voter-avatar" aria-hidden="true">
                        {(v.name || "G").slice(0, 1).toUpperCase()}
                      </span>
                      {v.name || "Guest"} → {optionById.get(v.optionId)?.title || "a title"}
                    </li>
                  ))}
                </ul>
              )}
              <p className="cvf-poster-meta cvs-mt-8">Updates every 10 seconds while this tab is open.</p>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
