import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ExternalLink, Server, Tv } from "lucide-react";

import Navbar from "../layout/Navbar";
import Footer from "../layout/Footer";
import SportsStreamPlayer from "./SportsStreamPlayer";

// Generic sports hub shell modeled on Formula1Page: brand topbar, the shared
// numbered-server stream player, a hub info card, and official coverage links.
function SportsHubPage({
  sportName,
  badge,
  tagline,
  accent,
  infoTitle,
  infoText,
  infoPoints = [],
  streams,
  officialLinks = [],
  topSection = null,
  streamContextLabel = null,
}) {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `CineVerse | ${sportName} Live Hub`;
    window.scrollTo({ top: 0, behavior: "instant" });
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, [sportName]);

  return (
    <div className="app-shell f1-hub-page">
      <Navbar onHome={() => navigate("/")} onSearch={() => navigate("/search")} />

      <main className="f1-hub-main">
        <div className="f1-ambient-glow" aria-hidden="true" />

        <div className="f1-hub-container">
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
                <span
                  className="f1-brand-mark"
                  style={
                    accent
                      ? { background: `linear-gradient(135deg, ${accent}, ${accent}99)` }
                      : undefined
                  }
                >
                  {badge}
                </span>
                <div>
                  <h1>{sportName} Live Hub</h1>
                  <p>{tagline}</p>
                </div>
              </div>
            </div>

            <span className="f1-ghost-btn" aria-label={`${streams.length} streaming servers available`}>
              <Server size={15} aria-hidden="true" />
              <span>{streams.length} Servers</span>
            </span>
          </div>

          {topSection}

          <SportsStreamPlayer
            sportName={sportName}
            streams={streams}
            contextLabel={streamContextLabel}
          />

          <section className="f1-featured-grid" aria-label={`${sportName} hub details`}>
            <article className="f1-session-feature-card">
              <div className="f1-session-feature-top">
                <div>
                  <span className="f1-eyebrow">{sportName} Live Hub</span>
                  <h2 className="f1-gp-title">{infoTitle}</h2>
                </div>
              </div>

              <p className="f1-stream-note" style={{ fontSize: "13.5px", color: "rgba(226, 238, 236, 0.72)" }}>
                {infoText}
              </p>

              {infoPoints.length > 0 && (
                <div className="f1-session-window-box">
                  {infoPoints.join(" · ")}
                </div>
              )}
            </article>

            <aside className="f1-watch-panel" aria-label={`Official ${sportName} coverage`}>
              <h3>Official {sportName} Coverage</h3>
              <p>
                Authorized broadcasters, league passes and free official streams for
                {sportName.toLowerCase()} fans.
              </p>

              <div className="f1-watch-actions">
                {officialLinks.map((link, index) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={index === 0 ? "f1-primary-btn" : "f1-secondary-btn"}
                  >
                    <Tv size={17} aria-hidden="true" />
                    <span>{link.label}</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>

              <span className="f1-data-credit">
                Third-party streams are embedded from external providers
              </span>
            </aside>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default SportsHubPage;
