import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Radio,
  Globe2,
  Play,
  X,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Maximize2,
  ExternalLink,
  Loader2,
  AlertCircle,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { API_BASE_URL } from "../services/apiBase";
import {
  NEWS_COUNTRIES,
  LIVE_NEWS_CHANNELS,
  getChannelsByCountry,
  getNewsCountry,
  getNewsYoutubeUrl,
} from "../data/liveNewsChannels";
import "../styles/feature-news.css";

const CHANNELS_PER_PAGE = 4;

export default function LiveNewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCountry = useMemo(() => {
    const c = String(searchParams.get("country") || "").toUpperCase();
    if (c === "ALL" || NEWS_COUNTRIES.some((n) => n.code === c)) return c;
    return "IN";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [selectedCountry, setSelectedCountry] = useState(initialCountry);
  const [activeChannel, setActiveChannel] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [channelDropdownOpen, setChannelDropdownOpen] = useState(false);
  const [channelPage, setChannelPage] = useState(0);
  const [lightsOff, setLightsOff] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [resolvedStream, setResolvedStream] = useState({
    status: "idle", // "idle" | "loading" | "ready" | "error"
    videoId: "",
    embedUrl: "",
    watchUrl: "",
    embeddable: true,
    error: "",
  });
  const screenBoxRef = useRef(null);

  // Resolve active channel's real live YouTube videoId via backend proxy
  useEffect(() => {
    if (!activeChannel) {
      setResolvedStream({
        status: "idle",
        videoId: "",
        embedUrl: "",
        watchUrl: "",
        embeddable: true,
        error: "",
      });
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;
    setResolvedStream({
      status: "loading",
      videoId: "",
      embedUrl: "",
      watchUrl: getNewsYoutubeUrl(activeChannel),
      embeddable: true,
      error: "",
    });

    const params = new URLSearchParams({
      handle: activeChannel.handle || "",
      channelId: activeChannel.channelId || "",
    });
    if (reloadKey > 0) params.set("refresh", "1");

    fetch(`${API_BASE_URL}/stream/news-live?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success || !json?.data?.embedUrl) {
          throw new Error(json?.message || "Live stream unavailable right now.");
        }
        return json.data;
      })
      .then((data) => {
        if (cancelled) return;
        if (data.embeddable === false) {
          setResolvedStream({
            status: "error",
            videoId: data.videoId || "",
            embedUrl: "",
            watchUrl: data.watchUrl || getNewsYoutubeUrl(activeChannel),
            embeddable: false,
            error: `${activeChannel.name} blocks embedding outside YouTube. Click below to watch live on YouTube.`,
          });
          return;
        }
        setResolvedStream({
          status: "ready",
          videoId: data.videoId,
          embedUrl: data.embedUrl,
          watchUrl: data.watchUrl || getNewsYoutubeUrl(activeChannel),
          embeddable: true,
          error: "",
        });
      })
      .catch((err) => {
        if (cancelled || err?.name === "AbortError") return;
        setResolvedStream({
          status: "error",
          videoId: "",
          embedUrl: "",
          watchUrl: getNewsYoutubeUrl(activeChannel),
          embeddable: true,
          error: err?.message || "Couldn't resolve the live stream right now.",
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeChannel, reloadKey]);

  useEffect(() => {
    document.title = "CineVerse | Live News Channels";
    window.scrollTo({ top: 0, behavior: "instant" });
    return () => {
      document.title = "CineVerse | Beyond Entertainment";
    };
  }, []);

  // Lock background scroll while player overlay is open
  useEffect(() => {
    if (!activeChannel) return undefined;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [activeChannel]);

  // Step-by-step Escape dismissal: dropdown -> drawer -> player
  useEffect(() => {
    if (!activeChannel) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (channelDropdownOpen) setChannelDropdownOpen(false);
      else if (drawerOpen) setDrawerOpen(false);
      else setActiveChannel(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeChannel, drawerOpen, channelDropdownOpen]);

  const channelsForCountry = useMemo(
    () => getChannelsByCountry(selectedCountry),
    [selectedCountry]
  );

  const currentCountryInfo = useMemo(
    () => getNewsCountry(selectedCountry),
    [selectedCountry]
  );

  const totalPages = Math.max(1, Math.ceil(channelsForCountry.length / CHANNELS_PER_PAGE));

  const activeChannelIndex = useMemo(() => {
    if (!activeChannel) return 0;
    const idx = channelsForCountry.findIndex((c) => c.id === activeChannel.id);
    return idx >= 0 ? idx : 0;
  }, [channelsForCountry, activeChannel]);

  const handleOpenChannel = useCallback(
    (channel) => {
      if (!channel) return;
      setActiveChannel(channel);
      setDrawerOpen(false);
      setChannelDropdownOpen(false);
      const pool = getChannelsByCountry(channel.country);
      if (selectedCountry !== "ALL" && selectedCountry !== channel.country) {
        setSelectedCountry(channel.country);
      }
      const idx = (selectedCountry === "ALL" ? LIVE_NEWS_CHANNELS : pool).findIndex(
        (c) => c.id === channel.id
      );
      setChannelPage(idx >= 0 ? Math.floor(idx / CHANNELS_PER_PAGE) : 0);
      setReloadKey(0);
    },
    [selectedCountry]
  );

  const handleCountryChange = useCallback(
    (code) => {
      setSelectedCountry(code);
      setChannelPage(0);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("country", code);
          return next;
        },
        { replace: true }
      );
      if (activeChannel) {
        const nextPool = getChannelsByCountry(code);
        if (nextPool.length > 0 && !nextPool.some((c) => c.id === activeChannel.id)) {
          setActiveChannel(nextPool[0]);
          setReloadKey((k) => k + 1);
        }
      }
    },
    [activeChannel, setSearchParams]
  );

  const handleOpenDrawer = useCallback(() => {
    setChannelPage(Math.floor(activeChannelIndex / CHANNELS_PER_PAGE));
    setDrawerOpen(true);
  }, [activeChannelIndex]);

  const handleCloseDrawer = useCallback(() => {
    setChannelDropdownOpen(false);
    setDrawerOpen(false);
  }, []);

  const handleFullscreen = () => {
    const el = screenBoxRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const countFor = (code) =>
    code === "ALL"
      ? LIVE_NEWS_CHANNELS.length
      : LIVE_NEWS_CHANNELS.filter((c) => c.country === code).length;

  return (
    <div className="cvn-page">
      <Navbar />

      <main className="cvn-main">
        {/* HERO + COUNTRY SELECTOR */}
        <section className="cvn-hero" aria-label="Live News Channels">
          <div>
            <div className="cvn-eyebrow">
              <span className="cvn-live-dot" aria-hidden="true" />
              <Radio size={12} />
              <span>24/7 LIVE NEWS</span>
            </div>
            <h1>Live News Around the World</h1>
            <p>
              Pick a country anytime to watch its official 24/7 YouTube live news channels inside the
              CineStream-style player with quick channel switching from the right-edge sidebar.
            </p>
          </div>

          <div className="cvn-country-select-wrap">
            <label htmlFor="cvn-country-dropdown">
              <Globe2 size={13} />
              <span>Select Country</span>
            </label>
            <select
              id="cvn-country-dropdown"
              className="cvn-country-select"
              value={selectedCountry}
              onChange={(e) => handleCountryChange(e.target.value)}
            >
              <option value="ALL">All Countries ({countFor("ALL")})</option>
              {NEWS_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({countFor(c.code)})
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* QUICK COUNTRY PILLS */}
        <div className="cvn-country-pills" role="tablist" aria-label="Choose news country">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCountry === "ALL"}
            className={`cvn-country-pill ${selectedCountry === "ALL" ? "is-active" : ""}`}
            onClick={() => handleCountryChange("ALL")}
          >
            <span className="cvn-pill-code">ALL</span>
            <span>Worldwide</span>
            <span className="cvn-pill-count">{countFor("ALL")}</span>
          </button>
          {NEWS_COUNTRIES.map((country) => (
            <button
              key={country.code}
              type="button"
              role="tab"
              aria-selected={selectedCountry === country.code}
              className={`cvn-country-pill ${selectedCountry === country.code ? "is-active" : ""}`}
              onClick={() => handleCountryChange(country.code)}
            >
              <span className="cvn-pill-code">{country.code}</span>
              <span>{country.name}</span>
              <span className="cvn-pill-count">{countFor(country.code)}</span>
            </button>
          ))}
        </div>

        {/* CHANNEL SECTION HEADER */}
        <div className="cvn-section-head">
          <h2>
            {selectedCountry === "ALL"
              ? "All Live News Channels"
              : `${currentCountryInfo?.name || selectedCountry} News Channels`}
          </h2>
          <span>
            {channelsForCountry.length}{" "}
            {channelsForCountry.length === 1 ? "channel" : "channels"} ·{" "}
            {selectedCountry === "ALL"
              ? "Official 24/7 YouTube live feeds"
              : currentCountryInfo?.tagline}
          </span>
        </div>

        {/* CHANNEL CARDS GRID */}
        <section className="cvn-grid" aria-label="Available live news channels">
          {channelsForCountry.map((channel) => {
            const cInfo = getNewsCountry(channel.country);
            return (
              <button
                key={channel.id}
                type="button"
                className="cvn-card"
                style={{ "--ch-accent": channel.accent }}
                onClick={() => handleOpenChannel(channel)}
              >
                <div className="cvn-card-top">
                  <div className="cvn-logo-badge" aria-hidden="true">
                    {channel.short}
                  </div>
                  <div className="cvn-card-badges">
                    <span className="cvn-live-pill">
                      <span className="cvn-live-dot" aria-hidden="true" />
                      LIVE
                    </span>
                    <span className="cvn-lang-pill">{channel.language}</span>
                  </div>
                </div>
                <div>
                  <h3>{channel.name}</h3>
                  <p>{channel.description}</p>
                </div>
                <div className="cvn-card-foot">
                  <span className="cvn-watch-btn">
                    <Play size={14} fill="currentColor" />
                    Watch Live
                  </span>
                  <span className="cvn-country-tag">
                    {cInfo?.name || channel.country} · {channel.category}
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      </main>

      <Footer />

      {/* CINESTREAM-STYLE CLASSIC LIVE NEWS PLAYER + RIGHT-EDGE DRAWER */}
      {activeChannel && (
        <div className={`player-overlay ${lightsOff ? "lights-off" : ""}`}>
          <div className="player-header">
            <div className="player-header-title-block">
              <span className="section-eyebrow">
                LIVE NEWS · {getNewsCountry(activeChannel.country)?.name || activeChannel.country}
              </span>
              <h2>{activeChannel.name}</h2>
            </div>
            <div className="player-header-actions">
              <button
                type="button"
                className={`lights-toggle-btn ${lightsOff ? "active" : ""}`}
                onClick={() => setLightsOff((prev) => !prev)}
                aria-label={lightsOff ? "Turn lights on" : "Turn lights off"}
              >
                <Lightbulb size={16} />
                <span>{lightsOff ? "Lights On" : "Lights Off"}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  setDrawerOpen(false);
                  setChannelDropdownOpen(false);
                  setActiveChannel(null);
                }}
                aria-label="Close live news player"
              >
                <X size={24} />
              </button>
            </div>
          </div>

          <div className="player-content">
            <div className="player-window">
              <div className={`cine-stream-container cine-classic-root ${drawerOpen ? "drawer-is-open" : ""}`}>
                <div className="cine-classic-stage">
                  <div
                    ref={screenBoxRef}
                    className={`cine-screen-box ${drawerOpen ? "is-blurred" : ""}`}
                  >
                    {resolvedStream.status === "ready" && resolvedStream.embedUrl ? (
                      <iframe
                        key={`${activeChannel.id}-${resolvedStream.videoId}-${reloadKey}`}
                        className="cine-stream-iframe"
                        src={resolvedStream.embedUrl}
                        title={`${activeChannel.name} Live News`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                    ) : resolvedStream.status === "error" ? (
                      <div className="cine-resolver-state" role="status" aria-live="polite">
                        <AlertCircle size={34} className="cine-resolver-icon is-error" aria-hidden="true" />
                        <h3>{activeChannel.name} couldn&apos;t load in player</h3>
                        <p>{resolvedStream.error}</p>
                        <div className="cine-resolver-actions">
                          <button
                            type="button"
                            className="cine-resolver-btn"
                            onClick={() => setReloadKey((k) => k + 1)}
                          >
                            <RefreshCw size={14} aria-hidden="true" />
                            <span>Retry</span>
                          </button>
                          <a
                            href={resolvedStream.watchUrl || getNewsYoutubeUrl(activeChannel)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cine-resolver-btn is-primary"
                            style={{ textDecoration: "none" }}
                          >
                            <ExternalLink size={14} aria-hidden="true" />
                            <span>Watch on YouTube</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="cine-resolver-state" role="status" aria-live="polite">
                        <Loader2 size={36} className="cv-spin-loader cine-resolver-spinner" aria-hidden="true" />
                        <h3>Connecting to {activeChannel.name}…</h3>
                        <p>Fetching active 24/7 YouTube live broadcast</p>
                      </div>
                    )}
                  </div>

                  {/* FIXED RIGHT-EDGE HANDLE (matches CineStream) */}
                  {!drawerOpen && (
                    <button
                      type="button"
                      className="cine-edge-toggle"
                      onClick={handleOpenDrawer}
                      aria-label="Open live news channel sidebar"
                      aria-expanded={drawerOpen}
                      title="Switch country & live channels"
                    >
                      <span className="cine-edge-toggle-chevron" aria-hidden="true">
                        <ChevronLeft size={14} strokeWidth={2.5} />
                      </span>
                      <span className="cine-edge-toggle-label">NEWS</span>
                      <span className="cine-edge-toggle-accent" aria-hidden="true" />
                    </button>
                  )}

                  {/* CLICK-OUTSIDE BACKDROP */}
                  {drawerOpen && (
                    <div
                      className="cine-drawer-backdrop"
                      onClick={handleCloseDrawer}
                      aria-hidden="true"
                    />
                  )}

                  {/* SLIDE-OVER RIGHT GLASS DRAWER (matches CineStream) */}
                  <aside
                    className={`cine-drawer ${drawerOpen ? "open" : ""}`}
                    role="dialog"
                    aria-modal={drawerOpen ? "true" : undefined}
                    aria-hidden={!drawerOpen}
                    aria-label="Live news channels and country switcher"
                  >
                    <div className="cine-drawer-topbar">
                      <button
                        type="button"
                        className={`cine-drawer-server-trigger ${channelDropdownOpen ? "is-open" : ""}`}
                        onClick={() => setChannelDropdownOpen((prev) => !prev)}
                        aria-expanded={channelDropdownOpen}
                        aria-haspopup="listbox"
                      >
                        <span className="cine-drawer-server-label">CHANNEL</span>
                        <span className="cine-drawer-server-current">
                          <span>{activeChannel.name}</span>
                          <ChevronDown
                            size={16}
                            className={`cine-drawer-server-caret ${channelDropdownOpen ? "rotated" : ""}`}
                          />
                        </span>
                      </button>

                      <button
                        type="button"
                        className="cine-drawer-close-btn"
                        onClick={handleCloseDrawer}
                        aria-label="Close channel panel"
                      >
                        <X size={19} strokeWidth={1.9} />
                      </button>
                    </div>

                    {/* 4-PER-PAGE CHANNEL DROPDOWN */}
                    {channelDropdownOpen && (
                      <div className="cine-drawer-server-dropdown" role="listbox" aria-label="Live news channels">
                        <div className="cine-drawer-server-list">
                          {channelsForCountry
                            .slice(
                              channelPage * CHANNELS_PER_PAGE,
                              (channelPage + 1) * CHANNELS_PER_PAGE
                            )
                            .map((ch, idx) => {
                              const globalIdx = channelPage * CHANNELS_PER_PAGE + idx;
                              const isActive = ch.id === activeChannel.id;
                              return (
                                <div
                                  key={ch.id}
                                  className={`cine-drawer-server-item ${isActive ? "active" : ""}`}
                                  role="option"
                                  aria-selected={isActive}
                                  tabIndex={0}
                                  onClick={() => {
                                    handleOpenChannel(ch);
                                    setChannelDropdownOpen(false);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      handleOpenChannel(ch);
                                      setChannelDropdownOpen(false);
                                    }
                                  }}
                                >
                                  <div className="cine-drawer-server-item-row">
                                    <div className="cine-drawer-server-item-left">
                                      <span className="cine-server-num">
                                        {String(globalIdx + 1).padStart(2, "0")}
                                      </span>
                                      <div className="cine-server-card-info">
                                        <span className="cine-server-name">{ch.name}</span>
                                        <span className="cine-server-quality">
                                          {ch.language} · {ch.category}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="cine-server-card-right">
                                      {isActive ? (
                                        <div className="cine-server-active-indicator">
                                          <span className="cine-pulse-dot" />
                                          <span className="cine-active-label">Live</span>
                                        </div>
                                      ) : (
                                        <span className="cine-server-badge">{ch.country}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>

                        <div className="cine-drawer-server-pager">
                          <span className="cine-drawer-page-info">
                            Channels {channelPage * CHANNELS_PER_PAGE + 1}–
                            {Math.min((channelPage + 1) * CHANNELS_PER_PAGE, channelsForCountry.length)} of{" "}
                            {channelsForCountry.length}
                          </span>
                          <div className="cine-drawer-pager-btns">
                            <button
                              type="button"
                              className="cine-drawer-page-btn"
                              onClick={() => setChannelPage((p) => Math.max(0, p - 1))}
                              disabled={channelPage === 0}
                            >
                              <ChevronLeft size={14} />
                              <span>Prev</span>
                            </button>
                            <button
                              type="button"
                              className="cine-drawer-page-btn primary"
                              onClick={() => setChannelPage((p) => Math.min(totalPages - 1, p + 1))}
                              disabled={(channelPage + 1) * CHANNELS_PER_PAGE >= channelsForCountry.length}
                            >
                              <span>Next</span>
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="cine-drawer-scroll">
                      {/* ACTIVE CHANNEL CARD */}
                      <div className="cine-drawer-media-card" style={{ padding: "18px", background: `linear-gradient(135deg, ${activeChannel.accent}55 0%, rgba(10, 14, 22, 0.96) 80%)`, minHeight: "110px", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                        <span className="cvn-live-pill" style={{ alignSelf: "flex-start", marginBottom: "8px" }}>
                          <span className="cvn-live-dot" aria-hidden="true" />
                          LIVE · {activeChannel.language}
                        </span>
                        <h2 className="cine-drawer-media-title">{activeChannel.name}</h2>
                        <p className="cine-drawer-media-sub">{activeChannel.description}</p>
                      </div>

                      {/* COUNTRY SWITCHER INSIDE DRAWER */}
                      <div className="cine-drawer-section">
                        <div className="cine-drawer-section-head">
                          <span className="cine-drawer-eyebrow">COUNTRY</span>
                          <span className="cine-drawer-count">{channelsForCountry.length} live</span>
                        </div>
                        <select
                          className="cvn-drawer-country-select"
                          value={selectedCountry}
                          onChange={(e) => handleCountryChange(e.target.value)}
                          aria-label="Switch news country"
                        >
                          <option value="ALL">All Countries ({countFor("ALL")})</option>
                          {NEWS_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({countFor(c.code)})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* QUICK ACTIONS */}
                      <div className="cine-drawer-controls" role="group" aria-label="Live stream actions">
                        <button
                          type="button"
                          className="cine-drawer-ctrl-btn"
                          onClick={() => setReloadKey((k) => k + 1)}
                        >
                          <RefreshCw size={14} />
                          <span>Reload</span>
                        </button>
                        <button
                          type="button"
                          className="cine-drawer-ctrl-btn"
                          onClick={handleFullscreen}
                        >
                          <Maximize2 size={14} />
                          <span>Fullscreen</span>
                        </button>
                        <a
                          href={getNewsYoutubeUrl(activeChannel)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cine-drawer-ctrl-btn"
                          style={{ textDecoration: "none" }}
                        >
                          <ExternalLink size={14} />
                          <span>YouTube</span>
                        </a>
                      </div>

                      {/* QUICK CHANNEL SWITCH LIST */}
                      <div className="cine-drawer-section">
                        <div className="cine-drawer-section-head">
                          <span className="cine-drawer-eyebrow">MORE IN {currentCountryInfo?.name?.toUpperCase() || "WORLDWIDE"}</span>
                        </div>
                        <div style={{ display: "grid", gap: "8px" }}>
                          {channelsForCountry.map((ch) => (
                            <button
                              key={`dr-${ch.id}`}
                              type="button"
                              className={`cvn-mini-card ${ch.id === activeChannel.id ? "is-active" : ""}`}
                              style={{ "--ch-accent": ch.accent }}
                              onClick={() => handleOpenChannel(ch)}
                            >
                              <span className="cvn-mini-badge">{ch.short}</span>
                              <span className="cvn-mini-meta">
                                <strong>{ch.name}</strong>
                                <span>{ch.language} · {ch.category}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            </div>

            {/* BELOW-PLAYER CHANNEL SWITCHER */}
            <div className="cvn-below-player-row">
              <h3>More Live Channels ({selectedCountry === "ALL" ? "Worldwide" : currentCountryInfo?.name})</h3>
              <div className="cvn-mini-grid">
                {channelsForCountry.map((ch) => (
                  <button
                    key={`bp-${ch.id}`}
                    type="button"
                    className={`cvn-mini-card ${ch.id === activeChannel.id ? "is-active" : ""}`}
                    style={{ "--ch-accent": ch.accent }}
                    onClick={() => handleOpenChannel(ch)}
                  >
                    <span className="cvn-mini-badge">{ch.short}</span>
                    <span className="cvn-mini-meta">
                      <strong>{ch.name}</strong>
                      <span>{ch.language} · {ch.category}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
