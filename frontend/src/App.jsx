import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import Home from "./pages/Home";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { LenisProvider, useLenis } from "./context/LenisContext";
import SpotlightSearch from "./components/common/SpotlightSearch";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { CineVerseEmblem } from "./components/common/CineVerseLogo";
import "lenis/dist/lenis.css";
import "./styles/global.css";
import "./styles/cinematic-refresh.css";

function lazyWithRetry(importer) {
  return lazy(async () => {
    const reloadKey = "cineverse_chunk_reload";
    try {
      const mod = await importer();
      try {
        sessionStorage.removeItem(reloadKey);
      } catch (_) {}
      return mod;
    } catch (err) {
      let alreadyReloaded = false;
      try {
        alreadyReloaded = sessionStorage.getItem(reloadKey) === "1";
        if (!alreadyReloaded) sessionStorage.setItem(reloadKey, "1");
      } catch (_) {}

      if (!alreadyReloaded) {
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    }
  });
}

const loadMovieDetails = () => import("./pages/MovieDetails");
const loadSearchPage = () => import("./pages/SearchPage");
const loadAuthPage = () => import("./pages/AuthPage");
const loadReelsPage = () => import("./pages/ReelsPage");
const loadMovieReelsPage = () => import("./pages/MovieReelsPage");
const loadAnimePage = () => import("./pages/AnimePage");
const loadActorPage = () => import("./pages/ActorPage");
const loadActorsFeedPage = () => import("./pages/ActorsFeedPage");
const loadOttPage = () => import("./pages/OttPage");
const loadOttSearchPage = () => import("./pages/OttSearchPage");
const loadFormula1Page = () => import("./pages/Formula1Page");

const MovieDetails = lazyWithRetry(loadMovieDetails);
const SearchPage = lazyWithRetry(loadSearchPage);
const AuthPage = lazyWithRetry(loadAuthPage);
const ReelsPage = lazyWithRetry(loadReelsPage);
const MovieReelsPage = lazyWithRetry(loadMovieReelsPage);
const AnimePage = lazyWithRetry(loadAnimePage);
const ActorPage = lazyWithRetry(loadActorPage);
const ActorsFeedPage = lazyWithRetry(loadActorsFeedPage);
const OttPage = lazyWithRetry(loadOttPage);
const OttSearchPage = lazyWithRetry(loadOttSearchPage);
const Formula1Page = lazyWithRetry(loadFormula1Page);

function RouteLoadingFallback() {
  return (
    <div
      className="movie-details-page"
      style={{
        minHeight: "100vh",
        background: "#070a0d",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "14px",
        color: "#b7c4c4",
      }}
      role="status"
      aria-live="polite"
    >
      <CineVerseEmblem size={42} />
      <span style={{ fontSize: "13px", letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.78 }}>
        Loading CineVerse...
      </span>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
      const frame = window.requestAnimationFrame(() => lenis.resize());
      return () => window.cancelAnimationFrame(frame);
    }
    window.scrollTo(0, 0);
    return undefined;
  }, [location.pathname, lenis]);

  useEffect(() => {
    document.title = "CineVerse | Beyond Entertainment";

    document.documentElement.style.scrollBehavior = "auto";

    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.error("CineVerse offline shell registration failed:", error);
      });
    }

    // ColorOS 17 Luminous Counter-Glow: track pointer coordinates on buttons
    let rafId = 0;
    let lastTarget = null;
    let lastX = 0;
    let lastY = 0;

    const handlePointerMove = (e) => {
      const btn = e.target?.closest?.("button, .cine-server-card");
      if (!btn) return;
      lastTarget = btn;
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (!lastTarget || !lastTarget.isConnected) return;
          const rect = lastTarget.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const px = (((lastX - rect.left) / rect.width) * 100).toFixed(1);
            const py = (((lastY - rect.top) / rect.height) * 100).toFixed(1);
            lastTarget.style.setProperty("--gx", `${px}%`);
            lastTarget.style.setProperty("--gy", `${py}%`);
          }
        });
      }
    };

    document.addEventListener("pointermove", handlePointerMove, { passive: true });

    // Pre-warm lazy route chunks on idle so navigating to Actor / Details / Anime opens instantly
    let idleId = 0;
    let timerId = 0;
    const warmRoutes = () => {
      loadMovieDetails().catch(() => {});
      loadActorPage().catch(() => {});
      loadSearchPage().catch(() => {});
      loadAnimePage().catch(() => {});
      loadActorsFeedPage().catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(warmRoutes, { timeout: 2200 });
    } else {
      timerId = window.setTimeout(warmRoutes, 1200);
    }

    return () => {
      document.removeEventListener("pointermove", handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (idleId && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  return (
    <div className="app">
      <div key={location.pathname} className="route-transition">
        <ErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/movie/:id" element={<MovieDetails />} />
              <Route path="/reels" element={<ReelsPage />} />
              <Route path="/movie-reels" element={<MovieReelsPage />} />
              <Route path="/anime" element={<AnimePage />} />
              <Route path="/actor/:id" element={<ActorPage />} />
              <Route path="/following" element={<ActorsFeedPage />} />
              <Route path="/ott/:slug" element={<OttPage />} />
              <Route path="/ott/:slug/search" element={<OttSearchPage />} />
              <Route path="/sports/f1" element={<Formula1Page />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />

              {/* Fallback for unknown routes */}
              <Route path="*" element={<Home />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <LenisProvider>
            <AppRoutes />
            <SpotlightSearch />
          </LenisProvider>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
