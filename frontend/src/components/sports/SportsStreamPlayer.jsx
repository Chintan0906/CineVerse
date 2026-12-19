import { useMemo, useState } from "react";
import { ExternalLink, Play, Server } from "lucide-react";

// Shared live-stream player + numbered server switcher for the sports hubs.
// Mirrors the Formula 1 hub player (f1-stream-* styles): the third-party
// iframe is only mounted after the viewer presses play or picks a server,
// and switching servers remounts it via `key`.
function SportsStreamPlayer({ sportName, streams, contextLabel }) {
  const [activeStreamId, setActiveStreamId] = useState(streams[0]?.id);
  const [streamStarted, setStreamStarted] = useState(false);

  const activeStream = useMemo(
    () => streams.find((stream) => stream.id === activeStreamId) || streams[0],
    [streams, activeStreamId]
  );

  if (!activeStream) return null;

  const activeIndex = streams.findIndex((stream) => stream.id === activeStream.id);
  const activeLabel = activeStream.label || `Server ${activeIndex + 1}`;
  const activeProvider = activeStream.provider ? ` · ${activeStream.provider}` : "";
  // Providers that send X-Frame-Options DENY/SAMEORIGIN cannot be iframed
  // cross-origin; fall back to opening them externally instead of a blank frame.
  const canEmbed = activeStream.embeddable !== false;

  const handleSelectStream = (streamId) => {
    setActiveStreamId(streamId);
    setStreamStarted(true);
  };

  return (
    <section className="f1-stream-section" aria-label={`Live ${sportName} stream`}>
      <div className="f1-stream-header">
        <div className="f1-stream-title-wrap">
          <span className="f1-stream-live-dot" aria-hidden="true" />
          <div>
            <h2>Live Stream</h2>
            <p>
              Now streaming via {activeLabel}
              {activeProvider}
              {contextLabel ? ` · ${contextLabel}` : ""} · {streams.length} servers available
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
          <span>Open {activeLabel}</span>
        </a>
      </div>

      <div className="f1-stream-frame-wrap">
        {streamStarted && !canEmbed ? (
          <div className="f1-stream-placeholder" role="note">
            <span className="f1-stream-play-icon">
              <ExternalLink size={26} aria-hidden="true" />
            </span>
            <span className="f1-stream-placeholder-title">External Player</span>
            <span className="f1-stream-placeholder-sub">
              {activeProvider.replace(" · ", "")} blocks embedding — use “Open {activeLabel}” above,
              or pick another server that plays inline.
            </span>
          </div>
        ) : streamStarted ? (
          <iframe
            key={activeStream.id}
            className="f1-stream-iframe"
            src={activeStream.url}
            title={`${sportName}${contextLabel ? ` (${contextLabel})` : ""} Live Stream - ${activeLabel}${activeProvider}`}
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
              Stream via {activeLabel}
              {activeProvider}
              {contextLabel ? ` · ${contextLabel}` : ""} — pick any of the {streams.length} servers below
            </span>
          </button>
        )}
      </div>

      <div className="f1-server-grid" role="group" aria-label="Select streaming server">
        {streams.map((stream, index) => {
          const isActive = stream.id === activeStream.id;
          const label = stream.label || `Server ${index + 1}`;
          return (
            <button
              key={stream.id}
              type="button"
              aria-pressed={isActive}
              aria-label={`${label}${stream.provider ? `: ${stream.provider}` : ""}`}
              title={stream.provider || label}
              className={`f1-server-chip ${isActive ? "is-active" : ""}`}
              onClick={() => handleSelectStream(stream.id)}
            >
              <Server size={13} aria-hidden="true" />
              <span>
                {label}
                {stream.provider ? ` · ${stream.provider}` : ""}
              </span>
            </button>
          );
        })}
      </div>

      <p className="f1-stream-note">
        CineVerse does not host or store any video content. Streams are embedded from
        external providers — if a server is unavailable or blocked, try another server above.
      </p>
    </section>
  );
}

export default SportsStreamPlayer;
