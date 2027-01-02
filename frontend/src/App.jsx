import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";

import Home from "./pages/Home";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import SpotlightSearch from "./components/common/SpotlightSearch";
import WatchlistPickerModal from "./components/common/WatchlistPickerModal";
import ButterflyIntro from "./components/common/ButterflyIntro";
import ErrorBoundary from "./components/common/ErrorBoundary";
import { CineVerseEmblem } from "./components/common/CineVerseLogo";
import "./styles/global.css";
import "./styles/cinematic-refresh.css";
import "./styles/features.css";
import "./styles/liquid-glass.css";
import TvNavigation from "./tv/TvNavigation";
import { isTv } from "./tv/tvMode";
import AppEffects from "./components/common/AppEffects";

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
const loadBollywoodPage = () => import("./pages/BollywoodPage");
const loadLiveNewsPage = () => import("./pages/LiveNewsPage");
const loadActorPage = () => import("./pages/ActorPage");
const loadActorsFeedPage = () => import("./pages/ActorsFeedPage");
const loadOttPage = () => import("./pages/OttPage");
const loadOttSearchPage = () => import("./pages/OttSearchPage");
const loadFormula1Page = () => import("./pages/Formula1Page");
const loadFootballPage = () => import("./pages/FootballPage");
const loadCricketPage = () => import("./pages/CricketPage");
const loadTennisPage = () => import("./pages/TennisPage");
const loadPlaylistPage = () => import("./pages/PlaylistPage");
const loadSettingsPage = () => import("./pages/SettingsPage");
const loadHistoryPage = () => import("./pages/HistoryPage");
const loadCalendarPage = () => import("./pages/CalendarPage");
const loadPickForMePage = () => import("./pages/PickForMePage");
const loadSwipePage = () => import("./pages/SwipePage");
const loadCollectionsPage = () => import("./pages/CollectionsPage");
const loadCollectionPage = () => import("./pages/CollectionPage");
const loadSharedListPage = () => import("./pages/SharedListPage");
const loadPartyPage = () => import("./pages/PartyPage");
const loadPartyRoomPage = () => import("./pages/PartyRoomPage");
const loadProfileStatsPage = () => import("./pages/ProfileStatsPage");

const MovieDetails = lazyWithRetry(loadMovieDetails);
const SearchPage = lazyWithRetry(loadSearchPage);
const AuthPage = lazyWithRetry(loadAuthPage);
const ReelsPage = lazyWithRetry(loadReelsPage);
const MovieReelsPage = lazyWithRetry(loadMovieReelsPage);
const AnimePage = lazyWithRetry(loadAnimePage);
const BollywoodPage = lazyWithRetry(loadBollywoodPage);
const LiveNewsPage = lazyWithRetry(loadLiveNewsPage);
const ActorPage = lazyWithRetry(loadActorPage);
const ActorsFeedPage = lazyWithRetry(loadActorsFeedPage);
const OttPage = lazyWithRetry(loadOttPage);
const OttSearchPage = lazyWithRetry(loadOttSearchPage);
const Formula1Page = lazyWithRetry(loadFormula1Page);
const FootballPage = lazyWithRetry(loadFootballPage);
const CricketPage = lazyWithRetry(loadCricketPage);
const TennisPage = lazyWithRetry(loadTennisPage);
const PlaylistPage = lazyWithRetry(loadPlaylistPage);
const SettingsPage = lazyWithRetry(loadSettingsPage);
const HistoryPage = lazyWithRetry(loadHistoryPage);
const CalendarPage = lazyWithRetry(loadCalendarPage);
const PickForMePage = lazyWithRetry(loadPickForMePage);
const SwipePage = lazyWithRetry(loadSwipePage);
const CollectionsPage = lazyWithRetry(loadCollectionsPage);
const CollectionPage = lazyWithRetry(loadCollectionPage);
const SharedListPage = lazyWithRetry(loadSharedListPage);
const PartyPage = lazyWithRetry(loadPartyPage);
const PartyRoomPage = lazyWithRetry(loadPartyRoomPage);
const ProfileStatsPage = lazyWithRetry(loadProfileStatsPage);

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

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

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

    if (!isTv) document.addEventListener("pointermove", handlePointerMove, { passive: true });

    // Pre-warm lazy route chunks on idle so navigating to Actor / Details / Anime opens instantly
    let idleId = 0;
    let timerId = 0;
    const warmRoutes = () => {
      if (isTv) return;
      loadMovieDetails().catch(() => {});
      loadActorPage().catch(() => {});
      loadSearchPage().catch(() => {});
      loadAnimePage().catch(() => {});
      loadBollywoodPage().catch(() => {});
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
              <Route path="/bollywood" element={<BollywoodPage />} />
              <Route path="/news" element={<LiveNewsPage />} />
              <Route path="/actor/:id" element={<ActorPage />} />
              <Route path="/following" element={<ActorsFeedPage />} />
              <Route path="/ott/:slug" element={<OttPage />} />
              <Route path="/ott/:slug/search" element={<OttSearchPage />} />
              <Route path="/playlist/:slug" element={<PlaylistPage />} />
              <Route path="/sports/f1" element={<Formula1Page />} />
              <Route path="/sports/football" element={<FootballPage />} />
              <Route path="/sports/cricket" element={<CricketPage />} />
              <Route path="/sports/tennis" element={<TennisPage />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/pick" element={<PickForMePage />} />
              <Route path="/swipe" element={<SwipePage />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/collection/:id" element={<CollectionPage />} />
              <Route path="/shared/list" element={<SharedListPage />} />
              <Route path="/party" element={<PartyPage />} />
              <Route path="/party/:id" element={<PartyRoomPage />} />
              <Route path="/me" element={<ProfileStatsPage />} />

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
          <ButterflyIntro />
          <AppRoutes />
          <AppEffects />
          <TvNavigation />
          <SpotlightSearch />
          <WatchlistPickerModal />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
