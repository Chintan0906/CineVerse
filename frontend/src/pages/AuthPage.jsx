import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  Clock3,
  Compass,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLenis } from "../context/LenisContext";
import CineVerseLogo from "../components/common/CineVerseLogo";
import "./AuthPage.css";

const SCREENSHOT_CHAPTERS = [
  {
    src: "/screenshots/01_home_hero.png",
    route: "cineverse.app/",
    label: "Spotlight",
    title: "Cinematic Spotlight Hero",
    caption: "Full-bleed trailers, crisp typography, and instant playback controls right from the opening frame.",
  },
  {
    src: "/screenshots/02_top10_catalogue.png",
    route: "cineverse.app/#top-10",
    label: "Top 10 & Browse",
    title: "Top 10 Trending & Genre Catalogue",
    caption: "Numbered Top 10 hits, genre pills, and smooth horizontal shelves without clutter.",
  },
  {
    src: "/screenshots/03_movie_details.png",
    route: "cineverse.app/movie/693134",
    label: "Title Details",
    title: "Deep Title & Trailer Experience",
    caption: "Full-viewport backdrops that blur progressively on scroll alongside trailer playback and quick actions.",
  },
  {
    src: "/screenshots/04_episodes_and_cast.png",
    route: "cineverse.app/movie/1396?type=tv",
    label: "Series & Cast",
    title: "Season Episodes, Cast & Profiles",
    caption: "Browse every season's episodes, explore full cast filmographies, and resume where you paused.",
  },
];

const FEATURES = [
  {
    icon: Compass,
    title: "Global catalogue",
    text: "Search movies, series, anime, and actors across the live TMDB archive.",
  },
  {
    icon: Bookmark,
    title: "Your watchlist",
    text: "Save favourites and follow creators so your personal queue stays in sync.",
  },
  {
    icon: Clock3,
    title: "Continue watching",
    text: "Exact episode and timestamp progress remembered between sessions.",
  },
  {
    icon: Sparkles,
    title: "Adaptive multi-server",
    text: "24 high-speed mirror feeds with custom subtitle sync and theater controls.",
  },
];

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const lenis = useLenis();

  const showcaseSectionRef = useRef(null);
  const heroCopyRef = useRef(null);
  const frameRefs = useRef([]);
  const progressBarRef = useRef(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);

  // Scroll-scrubbed chapter reveal inspired by Tasteskill photo-chapters & Sheryians card stack
  useEffect(() => {
    const section = showcaseSectionRef.current;
    if (!section) return undefined;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const isDesktop = () => window.innerWidth >= 769 && window.innerHeight >= 600;
    const count = SCREENSHOT_CHAPTERS.length;
    let rafId = 0;

    const applyProgress = (progress) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleY(${Math.max(0.06, progress).toFixed(4)})`;
      }

      const seg = 1 / (count - 1);
      let nextActive = 0;

      frameRefs.current.forEach((frame, i) => {
        if (!frame) return;
        let unveil = 1;
        let zoom = 1;
        let recede = 0;

        if (i === 0) {
          // Base frame stays revealed, gently recedes as card 1 enters
          const nextUnveil = clamp01(progress / seg);
          recede = easeOutCubic(nextUnveil);
        } else {
          const start = (i - 1) * seg;
          const local = clamp01((progress - start) / (seg * 0.88));
          unveil = easeOutCubic(local);
          zoom = 1.07 - 0.07 * unveil;

          if (i < count - 1) {
            const nextStart = i * seg;
            const nextLocal = clamp01((progress - nextStart) / (seg * 0.88));
            recede = easeOutCubic(nextLocal);
          }

          if (local >= 0.45) {
            nextActive = i;
          }
        }

        frame.style.setProperty("--unveil", unveil.toFixed(4));
        frame.style.setProperty("--zoom", zoom.toFixed(4));
        frame.style.setProperty("--recede", recede.toFixed(4));
      });

      setActiveChapter((prev) => (prev === nextActive ? prev : nextActive));
    };

    const resetStatic = () => {
      frameRefs.current.forEach((frame) => {
        if (!frame) return;
        frame.style.removeProperty("--unveil");
        frame.style.removeProperty("--zoom");
        frame.style.removeProperty("--recede");
      });
    };

    const measureAndDraw = () => {
      rafId = 0;
      if (reduceMotion || !isDesktop()) {
        resetStatic();
        return;
      }

      const rect = section.getBoundingClientRect();
      const maxScroll = Math.max(rect.height - window.innerHeight, 1);
      const progress = clamp01(-rect.top / maxScroll);
      applyProgress(progress);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(measureAndDraw);
      }
    };

    measureAndDraw();

    if (lenis) {
      lenis.on("scroll", onScroll);
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (lenis) {
        lenis.off("scroll", onScroll);
      } else {
        window.removeEventListener("scroll", onScroll);
      }
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [lenis]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) await register({ name, email, password });
      else await login({ email, password });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSpotlight(event) {
    const element = heroCopyRef.current;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    element.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
    element.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
  }

  function scrollToShowcase() {
    const target = showcaseSectionRef.current;
    if (!target) return;
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.25 });
    } else {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function scrollToChapter(index) {
    const section = showcaseSectionRef.current;
    if (!section) return;
    const isDesktop = window.innerWidth >= 769 && window.innerHeight >= 600;
    if (!isDesktop) {
      const card = frameRefs.current[index];
      if (card) {
        if (lenis) lenis.scrollTo(card, { offset: -90, duration: 1 });
        else card.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setActiveChapter(index);
      return;
    }

    const sectionTop = section.getBoundingClientRect().top + window.scrollY;
    const maxScroll = Math.max(section.offsetHeight - window.innerHeight, 1);
    const ratio = index / Math.max(SCREENSHOT_CHAPTERS.length - 1, 1);
    const destY = sectionTop + ratio * maxScroll;

    if (lenis) {
      lenis.scrollTo(destY, { duration: 1.15 });
    } else {
      window.scrollTo({ top: destY, behavior: "smooth" });
    }
  }

  function scrollToTopForm() {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.1 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const currentChapter = SCREENSHOT_CHAPTERS[activeChapter] || SCREENSHOT_CHAPTERS[0];

  return (
    <main className="auth-page">
      <div className="auth-aurora" aria-hidden="true">
        <span className="auth-aurora-blob auth-aurora-blob-a" />
        <span className="auth-aurora-blob auth-aurora-blob-b" />
        <span className="auth-aurora-grid" />
      </div>

      <header className="auth-navbar">
        <Link className="auth-brand-logo" to="/" aria-label="CineVerse home">
          <CineVerseLogo size="md" />
        </Link>
        <Link className="auth-home-link" to="/">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Home
        </Link>
      </header>

      {/* SCREEN 1: HERO SPLIT + AUTH FORM */}
      <section className="auth-hero-screen" aria-label="Sign in or create account">
        <div className="auth-layout">
          <div
            className="auth-showcase"
            ref={heroCopyRef}
            onPointerMove={handleSpotlight}
          >
            <span className="auth-spotlight" aria-hidden="true" />

            <div className="auth-showcase-copy" data-enter>
              <span className="auth-eyebrow">
                <span className="auth-pulse-dot" aria-hidden="true" />
                CINEVERSE · YOUR CINEMATIC SPACE
              </span>

              <h1>
                Stories worth<br />
                <span className="auth-gradient-text">staying in</span> for.
              </h1>

              <p>
                Discover movies, series, and anime with live TMDB metadata, resume
                playback across devices, and stream seamlessly across 24 mirrors.
              </p>

              <div className="auth-feature-grid">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                  <div className="auth-feature" key={title} tabIndex={0}>
                    <span className="auth-feature-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span className="auth-feature-body">
                      <strong>{title}</strong>
                      <small>{text}</small>
                    </span>
                  </div>
                ))}
              </div>

              <div className="auth-scroll-cue-row">
                <button
                  type="button"
                  className="auth-scroll-cue-btn"
                  onClick={scrollToShowcase}
                >
                  <span>Explore live app preview</span>
                  <ArrowDown size={16} aria-hidden="true" />
                </button>
                <span className="auth-scroll-cue-hint">Scroll down for chapter preview</span>
              </div>
            </div>
          </div>

          <section className="auth-card" aria-labelledby="auth-title" data-enter>
            <div className="auth-heading">
              <span className="auth-eyebrow">
                {isRegister ? "JOIN CINEVERSE" : "WELCOME BACK"}
              </span>
              <h2 id="auth-title">
                {isRegister ? "Create your account" : "Sign in to CineVerse"}
              </h2>
              <p>
                {isRegister
                  ? "Build a watchlist and sync your history everywhere."
                  : "Pick up right where you left off."}
              </p>
            </div>

            <form className="auth-form" onSubmit={handleSubmit} noValidate={false}>
              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Name</label>
                  <div className="auth-input-wrap">
                    <input
                      id="auth-name"
                      type="text"
                      name="name"
                      autoComplete="name"
                      placeholder="Your name"
                      minLength={2}
                      maxLength={60}
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email</label>
                <div className="auth-input-wrap">
                  <input
                    id="auth-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    maxLength={254}
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-input-wrap">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    placeholder={isRegister ? "At least 8 characters" : "Your password"}
                    minLength={isRegister ? 8 : undefined}
                    maxLength={128}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="auth-error" role="alert">
                  <ShieldCheck size={15} aria-hidden="true" />
                  {error}
                </p>
              )}

              <button className="auth-submit" type="submit" disabled={submitting}>
                <span className="auth-submit-label">
                  {submitting && <LoaderCircle className="auth-spinner" size={17} />}
                  {submitting ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
                </span>
                {!submitting && <ArrowRight className="auth-submit-arrow" size={17} aria-hidden="true" />}
              </button>
            </form>

            <p className="auth-switch">
              {isRegister ? "Already have an account?" : "New to CineVerse?"}{" "}
              <Link to={isRegister ? "/login" : "/register"}>
                {isRegister ? "Sign in" : "Create an account"}
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </p>

            <p className="auth-footnote">
              <ShieldCheck size={13} aria-hidden="true" />
              Your account details are stored securely on CineVerse.
            </p>
          </section>
        </div>
      </section>

      {/* SCREEN 2: LENIS SCROLL-SCRUBBED SCREENSHOT CHAPTERS (Tasteskill + Sheryians Showcase) */}
      <section
        id="auth-scroll-showcase"
        ref={showcaseSectionRef}
        className="auth-chapters-section"
        aria-label="Inside CineVerse screenshot tour"
      >
        <div className="auth-chapters-sticky">
          <div className="auth-chapters-header">
            <div className="auth-chapters-title-group">
              <span className="auth-gallery-kicker">INSIDE CINEVERSE</span>
              <h2>Built for fast, distraction-free streaming</h2>
            </div>

            <div className="auth-chapters-header-actions">
              <span className="auth-chapters-counter" aria-live="polite">
                0{activeChapter + 1} / 0{SCREENSHOT_CHAPTERS.length}
              </span>
              <button
                type="button"
                className="auth-top-btn"
                onClick={scrollToTopForm}
              >
                <ArrowUp size={15} aria-hidden="true" />
                <span>{isRegister ? "Create account" : "Sign in"}</span>
              </button>
            </div>
          </div>

          <div className="auth-chapters-grid">
            {/* Left chapter list & live progress line */}
            <div className="auth-chapters-rail">
              <div className="auth-rail-track" aria-hidden="true">
                <span className="auth-rail-fill" ref={progressBarRef} />
              </div>

              <ol className="auth-chapter-list">
                {SCREENSHOT_CHAPTERS.map((chapter, index) => {
                  const isActive = index === activeChapter;
                  return (
                    <li
                      key={chapter.src}
                      className={`auth-chapter-step${isActive ? " is-active" : ""}`}
                    >
                      <button
                        type="button"
                        className="auth-chapter-btn"
                        onClick={() => scrollToChapter(index)}
                        aria-current={isActive ? "step" : undefined}
                      >
                        <span className="auth-chapter-num">0{index + 1}</span>
                        <span className="auth-chapter-copy">
                          <strong>{chapter.title}</strong>
                          <span>{chapter.caption}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Right stacked browser stage where screenshots unveil one after another on scroll */}
            <div className="auth-chapters-stage">
              <div className="auth-browser-chrome" aria-hidden="true">
                <div className="auth-browser-dots">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="auth-browser-url">{currentChapter.route}</div>
                <span className="auth-browser-badge">{currentChapter.label}</span>
              </div>

              <div className="auth-stage-frames">
                {SCREENSHOT_CHAPTERS.map((chapter, index) => (
                  <figure
                    key={chapter.src}
                    ref={(el) => {
                      frameRefs.current[index] = el;
                    }}
                    className={`auth-stage-frame${index === activeChapter ? " is-active" : ""}`}
                    style={{ zIndex: index + 1 }}
                  >
                    <img
                      src={chapter.src}
                      alt={chapter.title}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      draggable="false"
                    />
                    <figcaption className="auth-stage-mobile-caption">
                      <span className="auth-chapter-num">0{index + 1}</span>
                      <div>
                        <strong>{chapter.title}</strong>
                        <p>{chapter.caption}</p>
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default AuthPage;
