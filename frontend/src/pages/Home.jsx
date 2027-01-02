import { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Play,
  Plus,
  Check,
  Search,
  X,
  Sparkles,
  Clock3,
  Star,
  Film,
  ChevronRight,
  Info,
  Loader2,
  Share2,
  Lightbulb,
  RefreshCw,
} from "lucide-react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import MovieRow from "../components/movie/MovieRow";
import MovieCard from "../components/movie/MovieCard";
import WatchlistFoldersView from "../components/movie/WatchlistFoldersView";
import { openListPicker } from "../components/common/WatchlistPickerModal";
import HeroSlideshow from "../components/hero/HeroSlideshow";
import CineStreamPlayer from "../components/player/CineStreamPlayer";
import StreamRecommendations from "../components/player/StreamRecommendations";
import CineVerseLogo, { CineVerseEmblem } from "../components/common/CineVerseLogo";
import Snowfall from "../components/common/Snowfall";
import { useLibrary } from "../hooks/useLibrary";
import { useMovies } from "../hooks/useMovies";
import { useHeroScrollBackdrop } from "../hooks/useHeroScrollBackdrop";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { OTT_PROVIDERS, getOttLogoUrl } from "../data/ottProviders";
import { SPORTS_HUBS } from "../data/sportsHubs";
import { CURATED_PLAYLISTS } from "../data/curatedPlaylists";
import { NEWS_COUNTRIES, LIVE_NEWS_CHANNELS } from "../data/liveNewsChannels";
import { getLatestF1Session, getF1SessionWeather } from "../services/f1Service";
import {
  searchMovies,
  getMovieById,
  getTVShowById,
  getTVSeasonEpisodes,
  discoverInfiniteGenre,
  getMovieRecommendations,
  getCuratedRecommendations,
  recordUserStreamingActivity,
  matchesGenreLabel,
  getWatchNextRow,
  getHiddenGemsRow,
  getShortMoviesUnder100,
  getPopularInCountryRow,
  getNewReleasesRow,
  getSimilarToWatchlistRow,
  getRecommendedActorRow,
  getBollywoodCatalog,
} from "../services/movieService";
import { buildUserTasteProfile, detectUserCountry } from "../utils/recommendationEngine";
import "../components/hero/HeroSlideshow.css";

function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const hasRestoredRef = useRef(false);
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    watchlist,
    lists,
    history,
    followedActors,
    skippedTitles,
    ratings,
    toggleWatchlist: updateWatchlist,
    toggleItemInList,
    createList,
    renameList,
    deleteList,
    recordPlay,
    saveProgress,
    removeFromContinueWatching,
    restoreToContinueWatching,
    startOver,
    clearHistory,
    skipTitle,
    unskipTitle,
  } = useLibrary();

  const [curatedRecommendations, setCuratedRecommendations] = useState([]);

  useEffect(() => {
    if (user) {
      getCuratedRecommendations()
        .then(data => setCuratedRecommendations(data))
        .catch(err => console.error("Failed to load curated recommendations:", err));
    }
  }, [user]);

  // Fetch the full movie and web-series catalogue for the home page.
  const {
    movies: apiMovies,
    categories: apiCategories,
    featuredMovies: apiFeatured,
    loading,
    error,
  } = useMovies();

  // Application state
  const watchId = searchParams.get("watch");
  const isStreamingQuery = Boolean(watchId);
  const isPlayerClosedByUserRef = useRef(false);
  const hasRestoredStreamOnMountRef = useRef(false);

  const [selectedMovie, setSelectedMovie] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeGenre, setActiveGenre] = useState("All");
  const [activeType, setActiveType] = useState("all");
  const [activeYear, setActiveYear] = useState("all");
  const [sortBy, setSortBy] = useState("popular");
  const [activeTab, setActiveTab] = useState("Home");
  const [playerMovie, setPlayerMovie] = useState(() => {
    if (!watchId) return null;
    try {
      const cached = sessionStorage.getItem("cineverse_current_stream");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (String(parsed.id) === String(watchId)) {
          const latestProgress = history.find(
            (item) => String(item.tmdbId || item.id) === String(watchId)
          );
          if (latestProgress) {
            const currentTime = Number(latestProgress.currentTime) || 0;
            return {
              ...parsed,
              ...latestProgress,
              resumePlayback: currentTime >= 15 && !latestProgress.completed,
            };
          }
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [playerSeasons, setPlayerSeasons] = useState([]);
  const [playerEpisodes, setPlayerEpisodes] = useState([]);
  const [playerSeason, setPlayerSeason] = useState(() => Number(searchParams.get("season") || 1));
  const [playerEpisode, setPlayerEpisode] = useState(() => Number(searchParams.get("episode") || 1));
  const [heroIndex, setHeroIndex] = useState(0);
  const [pendingSection, setPendingSection] = useState("");
  const [f1Preview, setF1Preview] = useState({ session: null, weather: null });
  const [bollywoodMovies, setBollywoodMovies] = useState([]);

  useEffect(() => {
    let active = true;
    getBollywoodCatalog()
      .then((catalog) => {
        if (active && Array.isArray(catalog?.popular) && catalog.popular.length > 0) {
          setBollywoodMovies(catalog.popular);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const session = await getLatestF1Session();
        const weather = await getF1SessionWeather("latest");
        if (active && (session || weather)) {
          setF1Preview({ session, weather });
        }
      } catch {
        // Keep static tagline if OpenF1 is temporarily unavailable.
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const [shareFeedback, setShareFeedback] = useState("");
  const [lightsOff, setLightsOff] = useState(false);

  const [hasBooted, setHasBooted] = useState(() => {
    try {
      return sessionStorage.getItem("cineverse_booted") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!loading && !hasBooted) {
      try {
        sessionStorage.setItem("cineverse_booted", "true");
        setHasBooted(true);
      } catch {
        // ignore
      }
    }
  }, [loading, hasBooted]);

  // Restore stream on page reload if not cached in sessionStorage (runs ONCE on mount)
  useEffect(() => {
    if (hasRestoredStreamOnMountRef.current) return;
    hasRestoredStreamOnMountRef.current = true;

    if (playerMovie) return; // already restored synchronously from sessionStorage on initial render!
    const initialWatchId = searchParams.get("watch");
    if (!initialWatchId) return;

    const watchType = searchParams.get("type");
    const s = Number(searchParams.get("season") || 1);
    const e = Number(searchParams.get("episode") || 1);
    const fetcher = watchType === "tv" ? getTVShowById(initialWatchId) : getMovieById(initialWatchId, watchType);
    fetcher
      .then((data) => {
        if (data && !isPlayerClosedByUserRef.current) {
          const isTv = Boolean(
            watchType === "tv" ||
            data.mediaType === "tv" ||
            data.isTV ||
            (data.seasons && data.seasons.length > 0)
          );
          handlePlay(
            {
              ...data,
              mediaType: isTv ? "tv" : "movie",
              isTV: isTv,
            },
            s,
            e
          );
        }
      })
      .catch((err) => console.warn("Could not restore stream on reload:", err));
  }, []);

  // Worldwide live search state
  const [globalSearchResults, setGlobalSearchResults] = useState([]);
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false);
  const [genreResults, setGenreResults] = useState([]);
  const [isLoadingGenre, setIsLoadingGenre] = useState(false);
  const [isLoadingMoreGenre, setIsLoadingMoreGenre] = useState(false);
  const [genrePage, setGenrePage] = useState(1);
  const [genreHasMore, setGenreHasMore] = useState(false);
  const [genreSeed, setGenreSeed] = useState(() => Date.now() + Math.floor(Math.random() * 100000));
  const [genreQuery, setGenreQuery] = useState("");
  const genreSentinelRef = useRef(null);

  useEffect(() => {
    if (!pendingSection || !["Home", "Watchlist"].includes(activeTab)) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const target = pendingSection === "trending-now"
        ? document.getElementById("trending-now") ||
          document.getElementById("trending-movies") ||
          document.getElementById("trending-series")
        : document.getElementById(pendingSection);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
      setPendingSection("");
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pendingSection, activeTab]);

// Verified TMDB synopses for popular franchise titles where raw list API returns empty/truncated overviews
const KNOWN_MOVIE_SYNOPSES = {
  // Dune: Part Three
  "1170608": "Nearly two decades after he seized control of the Imperium, Paul Atreides is now a ruthless Emperor, and must face the consequences of his reign as old allies return, terrifying new threats emerge, and betrayal lurks in every shadow. Haunted by visions of Imperial collapse and the reappearance of his long-lost love, Paul is drawn into a sweeping conspiracy, with Chani at the heart of its unfolding mystery. As enemies close in, Paul must confront the true cost of power and the fate of those he loves the most.",
  // Spider-Man: Brand New Day
  "969681": "Fighting crime full-time as Spider-Man in a world that doesn't remember him—and the pressure of seeing his old friends move on without him—sparks a change in Peter Parker he may not have the power to control. But that transformation might also be the only thing that can stop a shocking new threat to the city and those he loves - a powerful villain no one can even see.",
  // Spider-Man: Beyond the Spider-Verse
  "569094": "Miles Morales embarks on an epic cross-dimensional journey alongside Gwen Stacy and an alliance of Spider-Heroes to challenge destiny and save every dimension from total collapse.",
  // Avengers: Secret Wars
  "1022789": "Earth's mightiest heroes and allies across the multiverse unite to face the greatest multiversal cataclysm in history, where realities collide in a fight for the existence of all creation.",
  // Avengers: Doomsday
  "1003596": "The Avengers assemble to confront Doctor Doom as he threatens the multiversal timeline with cosmic mastery and technological dominance.",
  // The Batman Part II
  "1003598": "Bruce Wayne delves deeper into Gotham's criminal underworld as Batman, confronting new corrupt forces and psychological perils that threaten to unravel the city.",
  // Blade
  "592834": "Eric Brooks, the half-human, half-vampire hunter known as Blade, wages a covert war against an ancient vampire underworld scheming to subjugate humanity.",
  // Fantastic Four: First Steps
  "617126": "Marvel's First Family balances their roles as cosmic explorers with the responsibility of protecting an alternate retro-futuristic 1960s Earth from the planet-devouring Galactus.",
  // Superman (2025)
  "1064213": "Superman embarks on a journey to reconcile his Kryptonian heritage with his human upbringing as Clark Kent in Smallville, Kansas, standing as the embodiment of truth, justice, and kindness in a world that views kindness as old-fashioned.",
  // Tron: Ares
  "601467": "A highly sophisticated Program named Ares is sent from the digital realm into the real world on a perilous mission, marking humanity's momentous first contact with sentient artificial intelligence.",
  // Avatar: Fire and Ash
  "83533": "Jake Sully and Neytiri encounter the Ash People, a fiery and volatile Na'vi tribe led by Varang, putting the Sully family's unity and resilience to the ultimate test across uncharted territories of Pandora.",
  // Gladiator II
  "558449": "Years after witnessing the sacrifice of Maximus, Lucius enters the Colosseum after his homeland is conquered by tyrannical co-emperors, fighting to restore glory and honor to Rome.",
  // Deadpool & Wolverine
  "533535": "A listless Wade Wilson toils away in civilian life with his days as the mercenary Deadpool behind him. But when an existential crisis threatens his timeline, he must team up with an all-new Wolverine to save everything he holds dear.",
  // Captain America: Brave New World
  "823464": "Sam Wilson finds himself at the center of an escalating international conspiracy after meeting with President Thaddeus Ross, forcing him to uncover the truth behind a global plot before chaos consumes the world.",
  // Thunderbolts*
  "774370": "An irreverent team-up of Marvel's most unconventional antiheroes, assembled by covert intelligence to undertake dangerous black-ops missions where survival is far from guaranteed.",
  // Mission: Impossible - The Final Reckoning
  "575265": "Ethan Hunt and the IMF crew race against time across the globe to stop the rogue artificial intelligence Entity from securing absolute domination over world networks.",
};

function getCleanMovieSynopsis(movie, genres = []) {
  if (!movie) return "";
  const idStr = String(movie.id || movie.tmdbId || "");
  if (KNOWN_MOVIE_SYNOPSES[idStr]) {
    return KNOWN_MOVIE_SYNOPSES[idStr];
  }

  const titleLower = String(movie.title || movie.name || "").toLowerCase();
  if (titleLower.includes("dune") && (titleLower.includes("three") || titleLower.includes("3") || titleLower.includes("messiah"))) {
    return KNOWN_MOVIE_SYNOPSES["1170608"];
  }
  if (titleLower.includes("spider-man") && titleLower.includes("brand new day")) {
    return KNOWN_MOVIE_SYNOPSES["969681"];
  }
  if (titleLower.includes("beyond the spider-verse")) {
    return KNOWN_MOVIE_SYNOPSES["569094"];
  }
  if (titleLower.includes("secret wars")) {
    return KNOWN_MOVIE_SYNOPSES["1022789"];
  }
  if (titleLower.includes("doomsday")) {
    return KNOWN_MOVIE_SYNOPSES["1003596"];
  }
  if (titleLower.includes("tron") && titleLower.includes("ares")) {
    return KNOWN_MOVIE_SYNOPSES["601467"];
  }
  if (titleLower.includes("avatar") && titleLower.includes("ash")) {
    return KNOWN_MOVIE_SYNOPSES["83533"];
  }
  if (titleLower.includes("brave new world")) {
    return KNOWN_MOVIE_SYNOPSES["823464"];
  }
  if (titleLower.includes("thunderbolts")) {
    return KNOWN_MOVIE_SYNOPSES["774370"];
  }
  if (titleLower.includes("final reckoning")) {
    return KNOWN_MOVIE_SYNOPSES["575265"];
  }

  const raw = movie.overview || movie.description;
  if (raw && !raw.toLowerCase().includes("cineverse") && raw.trim().length >= 25) {
    return raw.trim();
  }

  const gList = Array.isArray(genres) && genres.length > 0 ? genres : ["Cinema"];
  const gStr = gList.slice(0, 2).join(" & ");
  const yearStr = movie.year ? ` (${movie.year})` : "";
  const titleStr = movie.title || movie.name || "This title";
  return `${titleStr}${yearStr} is an acclaimed ${gStr} story exploring high-stakes conflict, profound emotional journeys, and celebrated cinematic storytelling.`;
}

  // Helper to normalize any movie object
  const normalize = (movie) => {
    if (!movie) return null;
    const genres =
      Array.isArray(movie.genres) && movie.genres.length > 0
        ? movie.genres
        : Array.isArray(movie.genre)
        ? movie.genre
        : [movie.genre || "Cinema"];

    const description = getCleanMovieSynopsis(movie, genres);

    return {
      ...movie,
      description,
      overview: description,
      genre: genres[0] || "Cinema",
      genres,
      tags: movie.tags || genres.map((g) => g.toLowerCase()),
      trending: movie.trending ?? (parseFloat(movie.rating) >= 7.8),
      featured: movie.featured ?? false,
    };
  };

  // Master list of all movies normalized
  const movies = useMemo(() => {
    return apiMovies.map(normalize).filter(Boolean);
  }, [apiMovies]);

  function toggleWatchlist(mediaOrId) {
    const item = typeof mediaOrId === "object"
      ? mediaOrId
      : movies.find((movie) => String(movie.id) === String(mediaOrId)) || mediaOrId;
    updateWatchlist(item);
  }

  const isSaved = (mediaId) => watchlist.some(
    (item) => String(typeof item === "object" ? item.id : item) === String(mediaId)
  );

  // Featured movies for the hero billboard
  const featuredList = useMemo(() => {
    let list = [];
    if (apiFeatured && apiFeatured.length > 0) {
      list = apiFeatured.map(normalize).filter(Boolean);
    } else {
      const filtered = movies.filter((m) => m.featured);
      list = filtered.length > 0 ? filtered : movies.slice(0, 5);
    }
    // Only choose items that have verified backdrops and deep synopses for the billboard
    const qualified = list.filter(
      (m) =>
        m.backdrop &&
        !m.backdrop.includes("unsplash") &&
        m.description &&
        m.description.length >= 40 &&
        !m.description.toLowerCase().includes("cineverse")
    );
    return qualified.length >= 3 ? qualified.slice(0, 6) : list.slice(0, 6);
  }, [apiFeatured, movies]);

  // Active featured movie on the billboard
  const featuredMovie = featuredList[heroIndex] || featuredList[0] || movies[0] || null;

  const tasteProfile = useMemo(
    () =>
      buildUserTasteProfile({
        history,
        watchlist,
        lists,
        skippedTitles,
        ratings,
        followedActors,
      }),
    [history, watchlist, lists, skippedTitles, ratings, followedActors]
  );

  const userCountry = useMemo(() => detectUserCountry(), []);

  // Reference title for "Because You Watched":
  // Highest-affinity non-skipped/non-abandoned movie or series in history, or watchlist/top fallback
  const lastWatched = useMemo(() => {
    if (tasteProfile.becauseAnchor) return tasteProfile.becauseAnchor;
    if (watchlist && watchlist.length > 0) return watchlist[0];
    if (movies && movies.length > 0) return movies[0];
    return null;
  }, [tasteProfile.becauseAnchor, watchlist, movies]);

  const referenceId = lastWatched?.tmdbId || lastWatched?.id;
  const referenceTitle = lastWatched?.title || lastWatched?.name || "";
  const referenceType = lastWatched?.mediaType || (lastWatched?.isTV ? "tv" : "movie");

  const [becauseYouWatchedList, setBecauseYouWatchedList] = useState([]);
  const [strongRecs, setStrongRecs] = useState({
    watchNext: [],
    matchedSimilarUsers: 0,
    hiddenGems: [],
    shortMovies: [],
    popularCountry: [],
    newReleases: [],
    similarWatchlist: [],
    watchlistAnchors: [],
    actorRow: { actor: null, items: [] },
  });

  const recFetchKey = [
    tasteProfile.topGenres.slice(0, 2).join(","),
    tasteProfile.preferredLanguages.slice(0, 2).join(","),
    tasteProfile.watchedIds.slice(0, 5).join(","),
    watchlist.slice(0, 3).map((w) => w.tmdbId || w.id).join(","),
    followedActors?.[0]?.id || "",
    userCountry.code,
    tasteProfile.timeMood?.key || "evening",
  ].join("|");

  useEffect(() => {
    let active = true;
    const patchStrongRecs = (patch) => {
      if (!active) return;
      setStrongRecs((prev) => ({ ...prev, ...patch }));
    };

    getWatchNextRow(tasteProfile)
      .then((res) =>
        patchStrongRecs({
          watchNext: Array.isArray(res?.items) ? res.items : [],
          matchedSimilarUsers: Number(res?.matchedSimilarUsers) || 0,
        })
      )
      .catch(() => {});

    getHiddenGemsRow(tasteProfile)
      .then((items) => patchStrongRecs({ hiddenGems: Array.isArray(items) ? items : [] }))
      .catch(() => {});

    getShortMoviesUnder100(tasteProfile)
      .then((items) => patchStrongRecs({ shortMovies: Array.isArray(items) ? items : [] }))
      .catch(() => {});

    getPopularInCountryRow(userCountry.code, tasteProfile)
      .then((items) => patchStrongRecs({ popularCountry: Array.isArray(items) ? items : [] }))
      .catch(() => {});

    getNewReleasesRow(tasteProfile)
      .then((items) => patchStrongRecs({ newReleases: Array.isArray(items) ? items : [] }))
      .catch(() => {});

    getSimilarToWatchlistRow(watchlist, tasteProfile)
      .then((res) =>
        patchStrongRecs({
          similarWatchlist: Array.isArray(res?.items) ? res.items : [],
          watchlistAnchors: Array.isArray(res?.anchorTitles) ? res.anchorTitles : [],
        })
      )
      .catch(() => {});

    getRecommendedActorRow({
      followedActors,
      history,
      watchlist,
      profile: tasteProfile,
    })
      .then((actorData) =>
        patchStrongRecs({
          actorRow: actorData || { actor: null, items: [] },
        })
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [recFetchKey]);

  const filterSkipped = useCallback(
    (list) =>
      (Array.isArray(list) ? list : [])
        .map(normalize)
        .filter((m) => m && !tasteProfile.excludedIds.has(String(m.tmdbId || m.id || ""))),
    [tasteProfile.excludedIds]
  );

  const visibleWatchNext = useMemo(() => filterSkipped(strongRecs.watchNext), [strongRecs.watchNext, filterSkipped]);
  const visibleHiddenGems = useMemo(() => filterSkipped(strongRecs.hiddenGems), [strongRecs.hiddenGems, filterSkipped]);
  const visibleShortMovies = useMemo(() => filterSkipped(strongRecs.shortMovies), [strongRecs.shortMovies, filterSkipped]);
  const visiblePopularCountry = useMemo(() => filterSkipped(strongRecs.popularCountry), [strongRecs.popularCountry, filterSkipped]);
  const visibleNewReleases = useMemo(() => filterSkipped(strongRecs.newReleases), [strongRecs.newReleases, filterSkipped]);
  const visibleSimilarWatchlist = useMemo(
    () =>
      filterSkipped(strongRecs.similarWatchlist).filter(
        (m) => !tasteProfile.watchlistIds.has(String(m.tmdbId || m.id || ""))
      ),
    [strongRecs.similarWatchlist, filterSkipped, tasteProfile.watchlistIds]
  );
  const visibleActorItems = useMemo(
    () => filterSkipped(strongRecs.actorRow?.items || []),
    [strongRecs.actorRow?.items, filterSkipped]
  );

  useEffect(() => {
    if (!referenceId) return;
    let active = true;

    async function fetchBecauseYouWatched() {
      try {
        const recs = await getMovieRecommendations(referenceId, referenceType);
        if (active && recs && recs.length > 0) {
          setBecauseYouWatchedList(recs);
          return;
        }
      } catch (_) {}

      // Instant intelligent fallback based on catalogue genres
      if (active && movies.length > 0) {
        const targetGenres = Array.isArray(lastWatched?.genres) && lastWatched.genres.length > 0
          ? lastWatched.genres
          : [lastWatched?.genre || "Action"];
        const matched = movies
          .filter((m) => String(m.id) !== String(referenceId))
          .filter((m) => (m.genres || []).some((g) => targetGenres.includes(g)))
          .sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0))
          .slice(0, 20);

        setBecauseYouWatchedList(matched.length > 0 ? matched : movies.slice(4, 24));
      }
    }

    fetchBecauseYouWatched();

    return () => {
      active = false;
    };
  }, [referenceId, referenceType, movies.length]);

  // Curated Netflix categories with "Because You Watched" placed just before "Popular on CineVerse"
  const categories = useMemo(() => {
    let list = [];
    if (apiCategories && apiCategories.length > 0) {
      list = apiCategories.map((cat) => ({
        ...cat,
        movies: cat.movies.map(normalize).filter(Boolean),
      }));
    } else {
      list = [
        {
          id: "top-10",
          title: "Top 10 Movies Today",
          subtitle: "The most-watched titles right now on CineVerse",
          isTop10: true,
          movies: movies.slice(0, 10),
        },
        {
          id: "trending-now",
          title: "Trending Now",
          subtitle: "Everyone is watching these titles",
          movies: movies.filter((m) => m.trending),
        },
        {
          id: "popular-cineverse",
          title: "Popular on CineVerse",
          subtitle: "Loved by audiences worldwide",
          movies: movies.slice(0, 20),
        },
        {
          id: "action-thrillers",
          title: "Action & High-Octane Thrillers",
          subtitle: "Suspense, danger, and relentless action",
          movies: movies.filter((m) =>
            m.genres.some((g) => ["Action", "Adventure", "Thriller"].includes(g))
          ),
        },
        {
          id: "scifi-beyond",
          title: "Sci-Fi & Cosmic Worlds",
          subtitle: "Venture beyond the known universe",
          movies: movies.filter((m) =>
            m.genres.some((g) => ["Sci-Fi", "Fantasy"].includes(g))
          ),
        },
        {
          id: "critically-acclaimed",
          title: "Critically Acclaimed Masterpieces",
          subtitle: "Award winners and fan favourites",
          movies: [...movies].sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating)),
        },
        {
          id: "dramas-stories",
          title: "Emotional Dramas & Stories",
          subtitle: "Compelling narratives and deep emotions",
          movies: movies.filter((m) => m.genres.includes("Drama")),
        },
      ];
    }

    if (referenceTitle && becauseYouWatchedList.length > 0) {
      const filteredBecause = becauseYouWatchedList
        .map(normalize)
        .filter((m) => m && !tasteProfile.excludedIds.has(String(m.tmdbId || m.id || "")));
      if (filteredBecause.length > 0) {
        const becauseCategory = {
          id: "because-you-watched",
          title: `Because You Watched ${referenceTitle}`,
          subtitle: `Recommended movies & series inspired by your interest in ${referenceTitle}`,
          isRecommendationRow: true,
          movies: filteredBecause,
        };

        // Place just before "popular on cinesphere" (popular-cineverse)
        const popIdx = list.findIndex(
          (cat) =>
            cat.id === "popular-cineverse" ||
            cat.id?.includes("popular") ||
            cat.title?.toLowerCase().includes("popular")
        );

        if (popIdx !== -1) {
          const copy = [...list];
          copy.splice(popIdx, 0, becauseCategory);
          return copy;
        } else {
          return [...list.slice(0, 3), becauseCategory, ...list.slice(3)];
        }
      }
    }

    return list;
  }, [apiCategories, movies, referenceTitle, becauseYouWatchedList, tasteProfile.excludedIds]);

  // Consistent, clean genre filter chips across CineVerse
  const genres = useMemo(
    () => [
      "All",
      "Action",
      "Adventure",
      "Animation",
      "Comedy",
      "Crime",
      "Documentary",
      "Drama",
      "Family",
      "Fantasy",
      "Horror",
      "Mystery",
      "Romance",
      "Sci-Fi",
      "Thriller",
    ],
    []
  );

  const browseYears = useMemo(() => (
    [...new Set(movies.map((movie) => String(movie.year || "")).filter((year) => /^\d{4}$/.test(year)))]
      .sort((a, b) => Number(b) - Number(a))
  ), [movies]);

  // Real-time worldwide debounced search across all movies ever made via TMDB & OMDB
  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) {
      setGlobalSearchResults([]);
      setIsSearchingGlobal(false);
      return;
    }

    setIsSearchingGlobal(true);
    let active = true;

    const timer = setTimeout(async () => {
      try {
        const results = await searchMovies(query);
        if (active) {
          setGlobalSearchResults(results.map(normalize).filter(Boolean));
        }
      } catch (err) {
        console.error("Global search failed:", err);
      } finally {
        if (active) {
          setIsSearchingGlobal(false);
        }
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Live infinite shuffled TMDB genre discovery across worldwide movies, series & anime
  const hasLiveDiscover = activeGenre !== "All" || activeType !== "all" || activeYear !== "all";

  useEffect(() => {
    if (!hasLiveDiscover) {
      setGenreResults([]);
      setGenrePage(1);
      setGenreHasMore(false);
      setIsLoadingGenre(false);
      setIsLoadingMoreGenre(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setGenreResults([]);
    setGenrePage(1);
    setGenreHasMore(false);
    setIsLoadingGenre(true);

    discoverInfiniteGenre({
      genre: activeGenre,
      type: activeType,
      year: activeYear,
      sortBy,
      page: 1,
      seed: genreSeed,
      signal: controller.signal,
    })
      .then((res) => {
        if (!active || controller.signal.aborted) return;
        const normalized = (res.items || []).map(normalize).filter(Boolean);
        setGenreResults(normalized);
        setGenrePage(1);
        setGenreHasMore(Boolean(res.hasMore));
      })
      .catch((err) => {
        if (err?.name !== "AbortError") console.error("Genre fetch error:", err);
      })
      .finally(() => {
        if (active && !controller.signal.aborted) setIsLoadingGenre(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [hasLiveDiscover, activeGenre, activeType, activeYear, sortBy, genreSeed]);

  const loadMoreGenreTitles = useCallback(async () => {
    if (!hasLiveDiscover || isLoadingGenre || isLoadingMoreGenre || !genreHasMore) return;
    const nextPage = genrePage + 1;
    setIsLoadingMoreGenre(true);
    try {
      const res = await discoverInfiniteGenre({
        genre: activeGenre,
        type: activeType,
        year: activeYear,
        sortBy,
        page: nextPage,
        seed: genreSeed,
      });
      const incoming = (res.items || []).map(normalize).filter(Boolean);
      setGenreResults((prev) => {
        const seen = new Set(
          prev.map((m) => `${m.mediaType || (m.isTV ? "tv" : "movie")}:${m.id || m.tmdbId}`)
        );
        const fresh = incoming.filter((m) => {
          const k = `${m.mediaType || (m.isTV ? "tv" : "movie")}:${m.id || m.tmdbId}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        return [...prev, ...fresh];
      });
      setGenrePage(nextPage);
      setGenreHasMore(Boolean(res.hasMore));
    } catch {
      setGenreHasMore(false);
    } finally {
      setIsLoadingMoreGenre(false);
    }
  }, [hasLiveDiscover, isLoadingGenre, isLoadingMoreGenre, genreHasMore, genrePage, activeGenre, activeType, activeYear, sortBy, genreSeed]);

  // Automatic infinite scroll when sentinel enters viewport
  useEffect(() => {
    if (!hasLiveDiscover || !genreHasMore || isLoadingGenre || searchQuery.trim()) return undefined;
    const el = genreSentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMoreGenreTitles();
        }
      },
      { rootMargin: "420px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasLiveDiscover, genreHasMore, isLoadingGenre, searchQuery, loadMoreGenreTitles]);

  const handleShuffleGenre = useCallback(() => {
    setGenreSeed(Date.now() + Math.floor(Math.random() * 100000));
  }, []);

  // Local filtering when a genre chip is clicked + live infinite TMDB results
  const genreFilteredMovies = useMemo(() => {
    if (!hasLiveDiscover) return movies;
    if (genreResults.length > 0) return genreResults;
    if (isLoadingGenre) return [];
    const effectiveGenre =
      activeGenre !== "All"
        ? activeGenre
        : activeType === "anime"
        ? "Animation"
        : "All";
    if (effectiveGenre === "All") return movies;
    return movies.filter((movie) => matchesGenreLabel(movie.genres || [movie.genre], effectiveGenre));
  }, [movies, hasLiveDiscover, activeGenre, activeType, genreResults, isLoadingGenre]);

  // Display results when searching or filtering
  const displayedSearchResults = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    let results = [];

    if (trimmed.length > 0) {
      const globalList = globalSearchResults || [];
      // Local instant matches from current catalogue cache and movies for immediate feedback
      const localMatches = movies.filter((m) =>
        (m.title || "").toLowerCase().includes(trimmed) ||
        (m.overview || m.description || "").toLowerCase().includes(trimmed) ||
        (Array.isArray(m.genres) ? m.genres : [m.genre]).some((g) =>
          String(g || "").toLowerCase().includes(trimmed)
        )
      );

      // Merge: unique by mediaType + id
      const combined = [...globalList];
      for (const local of localMatches) {
        const localId = String(local.id || local.tmdbId || "");
        const localIsTv = Boolean(local.mediaType === "tv" || local.isTV);
        if (
          !combined.some((c) => {
            const cId = String(c.id || c.tmdbId || "");
            const cIsTv = Boolean(c.mediaType === "tv" || c.isTV);
            return cId === localId && cIsTv === localIsTv;
          })
        ) {
          combined.push(local);
        }
      }

      // Rank exact matches and starting matches highest
      combined.sort((a, b) => {
        const aTitle = (a.title || "").toLowerCase();
        const bTitle = (b.title || "").toLowerCase();
        const aExact = aTitle === trimmed;
        const bExact = bTitle === trimmed;
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;

        const aStarts = aTitle.startsWith(trimmed);
        const bStarts = bTitle.startsWith(trimmed);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;

        return Number(b.rating || 0) - Number(a.rating || 0);
      });

      results = combined;
    } else {
      results = genreFilteredMovies;
    }

    const innerQ = genreQuery.trim().toLowerCase();
    const filtered = results.filter((movie) => {
      const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
      const matchesType =
        activeType === "all" ||
        (activeType === "series"
          ? isTv
          : activeType === "anime"
          ? matchesGenreLabel(movie.genres || [movie.genre], "Animation")
          : !isTv);
      const matchesGenre =
        activeGenre === "All" || matchesGenreLabel(movie.genres || [movie.genre], activeGenre);
      const matchesYear = activeYear === "all" || String(movie.year || "") === activeYear;
      const matchesInnerSearch =
        !innerQ ||
        (movie.title || "").toLowerCase().includes(innerQ) ||
        (movie.overview || movie.description || "").toLowerCase().includes(innerQ);
      return matchesType && matchesGenre && matchesYear && matchesInnerSearch;
    });

    // Preserve shuffled live order for default "popular" discovery browsing
    if (!trimmed && sortBy === "popular" && hasLiveDiscover) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortBy === "title") return String(a.title || "").localeCompare(String(b.title || ""));
      if (sortBy === "newest") return Number(b.year || 0) - Number(a.year || 0);
      if (sortBy === "top_rated") return Number(b.rating || 0) - Number(a.rating || 0);
      const scoreOf = (x) =>
        Math.log10(Math.max(10, Number(x?.voteCount) || 40)) * 28 +
        (parseFloat(x?.rating) || 6.5) * 6 +
        Math.min(Number(x?.popularity) || 0, 120) * 0.25;
      return scoreOf(b) - scoreOf(a);
    });
  }, [searchQuery, globalSearchResults, movies, genreFilteredMovies, activeType, activeGenre, activeYear, sortBy, genreQuery, hasLiveDiscover]);

  const hasBrowseFilters = activeGenre !== "All" || activeType !== "all" || activeYear !== "all";

  function clearBrowseFilters() {
    setActiveGenre("All");
    setActiveType("all");
    setActiveYear("all");
    setSortBy("popular");
    setSearchQuery("");
    setGenreQuery("");
    setGlobalSearchResults([]);
  }

  // Watchlist movies
  const watchlistMovies = watchlist
    .map((saved) => {
      const savedId = typeof saved === "object" ? saved.id : saved;
      return movies.find((movie) => String(movie.id) === String(savedId)) || saved;
    })
    .filter((movie) => movie?.title && movie.title !== "Saved title");

  // Single card per title from where user left off, strictly sorted by most recently played
  const sortedHistory = useMemo(
    () => [...history].sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0)),
    [history]
  );

  const continueWatchingMovies = useMemo(() => {
    const seen = new Set();
    const result = [];
    for (const item of sortedHistory) {
      const id = String(item.tmdbId || item.id || "");
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (!item.completed && !item.removedFromContinue) {
        result.push(item);
      }
    }
    return result.slice(0, 12);
  }, [sortedHistory]);
  const [preciseStreamRecs, setPreciseStreamRecs] = useState([]);

  useEffect(() => {
    const targetId = playerMovie?.tmdbId || playerMovie?.id;
    if (!targetId) {
      setPreciseStreamRecs([]);
      return undefined;
    }
    let active = true;
    const isTvTarget = Boolean(playerMovie?.mediaType === "tv" || playerMovie?.isTV);
    getMovieRecommendations(targetId, isTvTarget ? "tv" : "movie")
      .then((list) => {
        if (active && Array.isArray(list)) {
          setPreciseStreamRecs(list);
        }
      })
      .catch(() => {
        if (active) setPreciseStreamRecs([]);
      });
    return () => {
      active = false;
    };
  }, [playerMovie?.id, playerMovie?.tmdbId, playerMovie?.mediaType, playerMovie?.isTV]);

  const streamRecommendations = preciseStreamRecs.length > 0
    ? preciseStreamRecs
    : playerMovie
    ? movies
        .filter((movie) => String(movie.id) !== String(playerMovie.id))
        .map((movie) => ({
          movie,
          score: (movie.genres || []).filter((genre) =>
            (playerMovie.genres || []).includes(genre)
          ).length,
        }))
        .sort((a, b) => b.score - a.score || Number(b.movie.rating || 0) - Number(a.movie.rating || 0))
        .map(({ movie }) => movie)
        .slice(0, 8)
    : [];

  // Scroll to a section
  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  // Open the video player and persist to URL so reload stays on player
  function handlePlay(movie, seasonParam, episodeParam) {
    isPlayerClosedByUserRef.current = false;
    setSelectedMovie(null);
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    const initialSeason = Number(seasonParam || movie.season || 1);
    const initialEpisode = Number(episodeParam || movie.episode || 1);

    setPlayerSeason(initialSeason);
    setPlayerEpisode(initialEpisode);
    setPlayerSeasons(movie.seasons || []);
    setPlayerEpisodes(movie.episodes || []);

    const playMedia = {
      ...movie,
      season: initialSeason,
      episode: initialEpisode,
      isTV: isTv,
      mediaType: isTv ? "tv" : "movie",
    };
    recordPlay(playMedia, { season: initialSeason, episode: initialEpisode });
    recordUserStreamingActivity(playMedia, { completionPercent: Number(movie.progressPercent) || 5 });
    setPlayerMovie(playMedia);
    try {
      sessionStorage.setItem("cineverse_current_stream", JSON.stringify(playMedia));
    } catch {
      // ignore
    }

    // Save playback info to URL parameters so page refresh does not close the player
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("watch", String(movie.id));
      next.delete("server");
      if (isTv) {
        next.set("type", "tv");
        next.set("season", String(initialSeason));
        next.set("episode", String(initialEpisode));
      } else {
        next.delete("type");
        next.delete("season");
        next.delete("episode");
      }
      next.delete("movie");
      return next;
    }, { replace: true });
  }

  function handleResume(movie) {
    if (!movie) return;
    const currentTime = Math.max(0, Number(movie.currentTime) || 0);
    handlePlay({
      ...movie,
      currentTime,
      resumePlayback: currentTime >= 15 && !movie.completed,
    }, movie.season, movie.episode);
  }

  function handleStartOver(movie) {
    if (!movie) return;
    const s = Number(movie.season || 1);
    const e = Number(movie.episode || 1);
    startOver(movie, { season: s, episode: e });
    handlePlay(
      {
        ...movie,
        currentTime: 0,
        progressPercent: 0,
        completed: false,
        resumePlayback: false,
      },
      s,
      e
    );
  }

  function handleRemoveFromContinueWatching(movie) {
    if (!movie) return;
    removeFromContinueWatching(movie);
    if ((Number(movie.progressPercent) || 0) < 15) {
      skipTitle(movie);
      recordUserStreamingActivity(movie, { skipped: true });
    }
    showToast(`Removed "${movie.title}" from Continue Watching`, {
      type: "info",
      onUndo: () => {
        restoreToContinueWatching(movie);
        unskipTitle(movie);
      },
    });
  }

  function handleSkipRecommendation(movie) {
    if (!movie) return;
    skipTitle(movie);
    recordUserStreamingActivity(movie, { skipped: true });
    showToast(`Skipped "${movie.title}" — hidden from recommendations`, {
      type: "info",
      onUndo: () => {
        unskipTitle(movie);
        recordUserStreamingActivity(movie, { skipped: false });
      },
    });
  }

  function handleClosePlayer() {
    isPlayerClosedByUserRef.current = true;
    hasRestoredStreamOnMountRef.current = true;
    setPlayerMovie(null);
    try {
      sessionStorage.removeItem("cineverse_current_stream");
    } catch {
      // ignore
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("watch");
      next.delete("server");
      next.delete("type");
      next.delete("season");
      next.delete("episode");
      return next;
    }, { replace: true });
  }

  // Clicking any movie/series card navigates directly to the full details/info page
  const handleSelectMovie = useCallback((movie) => {
    if (!movie) return;
    const isTv = Boolean(movie.mediaType === "tv" || movie.isTV);
    navigate(`/movie/${movie.id}${isTv ? "?type=tv" : ""}`, {
      state: {
        mediaType: isTv ? "tv" : "movie",
        isTV: isTv,
        season: movie.season,
        episode: movie.episode,
        title: movie.title,
        movie,
      },
    });
  }, [navigate]);

  function handleCloseMovie() {
    setSelectedMovie(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("movie");
      return next;
    }, { replace: true });
  }

  // Load TV show seasons and episodes if playerMovie is TV series
  useEffect(() => {
    if (!playerMovie) return undefined;
    const isTv = Boolean(playerMovie.mediaType === "tv" || playerMovie.isTV);
    if (!isTv) {
      setPlayerSeasons([]);
      setPlayerEpisodes([]);
      return undefined;
    }

    let active = true;
    getTVShowById(playerMovie.id)
      .then((data) => {
        if (!active) return;
        const validSeasons = (data?.seasons || []).filter((s) => s.season_number >= 0);
        if (validSeasons.length > 0) {
          setPlayerSeasons(validSeasons);
        }
      })
      .catch(() => {});

    getTVSeasonEpisodes(playerMovie.id, playerSeason)
      .then((eps) => {
        if (!active) return;
        if (eps && eps.length > 0) {
          setPlayerEpisodes(eps);
        } else {
          setPlayerEpisodes(Array.from({ length: 10 }, (_, i) => ({
            episodeNumber: i + 1,
            name: `Episode ${i + 1}`,
          })));
        }
      })
      .catch(() => {
        if (!active) return;
        setPlayerEpisodes(Array.from({ length: 10 }, (_, i) => ({
          episodeNumber: i + 1,
          name: `Episode ${i + 1}`,
        })));
      });

    return () => {
      active = false;
    };
  }, [playerMovie?.id, playerMovie?.mediaType, playerMovie?.isTV, playerSeason]);

  const handlePlayerProgress = useCallback((media, currentTime, duration, episode) => {
    saveProgress(media, currentTime, duration, episode);
    const pct = duration > 0 ? Math.min(100, Math.round((Number(currentTime) / Number(duration)) * 100)) : 0;
    if (pct >= 15) {
      recordUserStreamingActivity(media, { completionPercent: pct });
    }
  }, [saveProgress]);

  function showHistory() {
    setActiveTab("History");
    setActiveGenre("All");
    setActiveType("all");
    setActiveYear("all");
    setSortBy("popular");
    setSearchQuery("");
    setSearchOpen(false);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("tab", "History");
      return next;
    }, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showHome() {
    setActiveTab("Home");
    setActiveGenre("All");
    setActiveType("all");
    setActiveYear("all");
    setSortBy("popular");
    setSearchQuery("");
    setSearchOpen(false);
    setPendingSection("");
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("tab");
      return next;
    }, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showHomeSection(sectionId) {
    setActiveTab("Home");
    setActiveGenre("All");
    setActiveType("all");
    setActiveYear("all");
    setSortBy("popular");
    setSearchQuery("");
    setSearchOpen(false);
    setPendingSection(sectionId);
  }

  // Automatic state restoration on page reload (preserves playback, active movie, tab, and genre)
  useEffect(() => {
    if (loading || hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const movieId = searchParams.get("movie");
    const tabParam = searchParams.get("tab");
    const genreParam = searchParams.get("genre");

    if (tabParam && ["Watchlist", "History", "Trending", "Discover"].includes(tabParam)) {
      setActiveTab(tabParam);
    }

    if (genreParam) {
      setActiveGenre(genreParam);
    }

    if (movieId) {
      const modalType = searchParams.get("type") || undefined;
      const found = movies.find((m) => {
        if (String(m.id) !== String(movieId)) return false;
        if (!modalType) return true;
        const mIsTv = Boolean(m.mediaType === "tv" || m.isTV);
        return modalType === "tv" ? mIsTv : !mIsTv;
      });
      if (found) {
        handleSelectMovie(found);
      } else {
        getMovieById(movieId, modalType)
          .then((data) => {
            if (data) handleSelectMovie(data);
          })
          .catch((err) => console.warn("Could not restore movie modal on reload:", err));
      }
    }
  }, [loading, movies, searchParams]);

  const homeShellRef = useRef(null);

  // Loading state (Prime / Netflix cinematic boot animation - only on cold session boot and NEVER when streaming)
  const isColdBoot = !hasBooted && !isStreamingQuery;
  const hasHeroBackdrop = Boolean(!searchQuery && activeTab === "Home" && !hasBrowseFilters && featuredList.length > 0);

  useHeroScrollBackdrop(homeShellRef, hasHeroBackdrop && !(loading && isColdBoot) && !error);

  // Handle Escape key
  function handleModalKeyDown(event) {
    if (event.key === "Escape") {
      if (playerMovie) {
        handleClosePlayer();
      } else if (selectedMovie) {
        handleCloseMovie();
      }
      setSearchOpen(false);
    }
  }

  if (loading && isColdBoot) {
    return (
      <div
        className="app-shell"
        style={{
          minHeight: "100dvh",
          background: "#02040a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        role="status"
        aria-live="polite"
        aria-label="Loading CineVerse"
      >
        <Loader2 size={32} className="cv-spin-loader" style={{ opacity: 0.7 }} />
      </div>
    );
  }

  // API error state
  if (error) {
    return (
      <div className="app-shell error-screen">
        <CineVerseLogo size="lg" />
        <p>{error}</p>
        <p>Check that your backend is running at http://localhost:3000.</p>
        <button
          className="btn-primary"
          onClick={() => window.location.reload()}
        >
          Try Again
        </button>
      </div>
    );
  }

  const handleShareSite = async () => {
    const shareData = {
      title: "CineVerse",
      text: "Discover movies and series on CineVerse.",
      url: window.location.origin,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareData.url);
      setShareFeedback("Link copied");
    } catch {
      setShareFeedback("Could not copy link");
    }

    window.setTimeout(() => setShareFeedback(""), 2400);
  };

  return (
    <div
      ref={homeShellRef}
      className={`app-shell ${hasHeroBackdrop ? "has-hero-backdrop" : ""}`}
      onKeyDown={handleModalKeyDown}
      tabIndex={-1}
    >
      <Snowfall />

      {/* NAVIGATION */}
      <Navbar
        onHome={showHome}
        onDiscover={() => showHomeSection("discovery")}
        onTrending={() => showHomeSection("trending-now")}
        onSearch={() => navigate("/search")}
        onWatchlist={() => {
          setActiveTab("Watchlist");
          setSearchQuery("");
          setActiveGenre("All");
          setPendingSection("discovery");
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set("tab", "Watchlist");
            return next;
          }, { replace: true });
        }}
        onHistory={showHistory}
      />

      {/* SEARCH BAR (WORLDWIDE LIVE SEARCH) */}
      {searchOpen && (
        <div className="search-panel">
          {isSearchingGlobal ? (
            <Loader2 size={20} className="spinning-loader" />
          ) : (
            <Search size={20} />
          )}

          <input
            type="search"
            placeholder="Search ANY movie in the world (e.g. Avatar, Titanic, Inception, RRR)..."
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setActiveTab("Home");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const q = searchQuery.trim();
                if (q) {
                  setIsSearchingGlobal(true);
                  searchMovies(q)
                    .then((results) => setGlobalSearchResults(results.map(normalize).filter(Boolean)))
                    .catch(() => {})
                    .finally(() => setIsSearchingGlobal(false));
                }
              }
            }}
            aria-label="Search movies worldwide"
            autoFocus
          />

          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setGlobalSearchResults([]);
              }}
              aria-label="Clear search"
              className="search-clear-btn"
            >
              <X size={18} />
            </button>
          )}

          <button
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery("");
              setGlobalSearchResults([]);
            }}
            aria-label="Close search"
            className="search-close-btn"
          >
            <X size={20} />
          </button>
        </div>
      )}

      <main>
        {/* HERO SLIDESHOW - NETFLIX STYLE AUTO-PLAY (SYNCHRONOUS LOAD WITH HOMEPAGE) */}
        {!searchQuery && activeTab === "Home" && !hasBrowseFilters && featuredList.length > 0 && (
          <HeroSlideshow
            featuredMovies={featuredList}
            watchlist={watchlist}
            onToggleWatchlist={toggleWatchlist}
            onPlay={handlePlay}
          />
        )}

        {/* DISCOVERY HEADER / GENRE PILLS */}
        <section className="discovery-bar" id="discovery">
          <div>
            <span className="section-eyebrow">
              <Sparkles size={12} />
              DISCOVER TRENDING MOVIES & WEB SERIES
            </span>

            <h2>
              {searchQuery
                ? isSearchingGlobal
                  ? `Searching worldwide for "${searchQuery}"...`
                  : `Worldwide Search Results for "${searchQuery}"`
                : activeTab === "Watchlist"
                ? `Your Watchlist (${watchlistMovies.length})`
                : activeTab === "History"
                ? `Watch History (${history.length})`
                : activeGenre !== "All"
                ? `${activeGenre} Films`
                : "Browse Series & Catalogues"}
            </h2>
          </div>

          {activeTab === "Home" && (
            <div className="browse-control-stack">
              <div className="genre-filters" aria-label="Filter by genre">
                {genres.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    className={activeGenre === genre && !searchQuery ? "active" : ""}
                    aria-pressed={activeGenre === genre && !searchQuery}
                    onClick={() => {
                      setActiveGenre(genre);
                      setSearchQuery("");
                      setGenreQuery("");
                      setGenreSeed(Date.now() + Math.floor(Math.random() * 100000));
                    }}
                  >
                    {genre}
                  </button>
                ))}
              </div>

              <div className="browse-filter-controls" aria-label="More browsing filters">
                <label className="browse-select">
                  <span>Show</span>
                  <select value={activeType} onChange={(event) => setActiveType(event.target.value)}>
                    <option value="all">Movies &amp; series</option>
                    <option value="movie">Movies</option>
                    <option value="series">Series</option>
                    <option value="anime">Anime</option>
                  </select>
                </label>
                <label className="browse-select">
                  <span>Year</span>
                  <select value={activeYear} onChange={(event) => setActiveYear(event.target.value)}>
                    <option value="all">Any year</option>
                    {browseYears.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </label>
                <label className="browse-select">
                  <span>Sort</span>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                    <option value="popular">Most popular</option>
                    <option value="top_rated">Top rated</option>
                    <option value="newest">Newest</option>
                    <option value="title">Title A–Z</option>
                  </select>
                </label>
                {(hasBrowseFilters || searchQuery) && (
                  <button type="button" className="browse-clear-button" onClick={clearBrowseFilters}>
                    Clear filters
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* MOVIE CATALOGUE & SEARCH RESULTS */}
        <div className="catalogue">
          {/* WATCHLIST FOLDERS & CUSTOM LISTS VIEW */}
          {activeTab === "Watchlist" && (
            <WatchlistFoldersView
              lists={lists}
              watchlist={watchlistMovies}
              onSelectMovie={handleSelectMovie}
              onPlayMovie={handlePlay}
              onToggleWatchlist={toggleWatchlist}
              onToggleItemInList={toggleItemInList}
              onCreateList={createList}
              onRenameList={renameList}
              onDeleteList={deleteList}
              onBrowseHome={() => {
                setActiveTab("Home");
                scrollToSection("home");
              }}
            />
          )}

          {/* WORLDWIDE SEARCH OR GENRE FILTER RESULTS GRID */}
          {(searchQuery || hasBrowseFilters) && !["Watchlist", "History"].includes(activeTab) && (
            <div className="search-grid-wrapper">
                <div className="search-grid-header" style={{ flexWrap: "wrap", gap: "12px" }}>
                <div>
                  <h3 className="search-grid-title">
                    {searchQuery
                      ? `Worldwide titles matching "${searchQuery}"`
                      : `${activeGenre !== "All" ? `${activeGenre} · ` : ""}${activeType === "movie" ? "Movies" : activeType === "series" ? "Series" : activeType === "anime" ? "Anime" : "Titles"}${activeYear !== "all" ? ` from ${activeYear}` : ""}`}
                  </h3>
                  <p className="search-grid-subtitle">
                    {isSearchingGlobal
                      ? "Querying TMDB international database..."
                      : isLoadingGenre
                      ? `Shuffling infinite ${activeGenre !== "All" ? activeGenre : ""} catalogue from TMDB...`
                      : `${displayedSearchResults.length} ${displayedSearchResults.length === 1 ? "title" : "titles"} loaded${genreHasMore && !searchQuery ? " · scroll for more" : ""}${sortBy === "popular" ? " · shuffled live" : sortBy === "top_rated" ? " · top rated" : sortBy === "newest" ? " · newest first" : " · A–Z"}`}
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  {!searchQuery && hasLiveDiscover && (
                    <>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "0 12px",
                          height: "36px",
                          borderRadius: "999px",
                          background: "rgba(255,255,255,0.06)",
                          border: "1px solid rgba(255,255,255,0.14)",
                        }}
                      >
                        <Search size={14} style={{ opacity: 0.65 }} />
                        <input
                          type="text"
                          value={genreQuery}
                          onChange={(e) => setGenreQuery(e.target.value)}
                          placeholder={`Filter in ${activeGenre !== "All" ? activeGenre : "results"}...`}
                          aria-label="Filter within current genre results"
                          style={{
                            background: "transparent",
                            border: 0,
                            outline: "none",
                            color: "#fff",
                            fontSize: "13px",
                            width: "150px",
                          }}
                        />
                        {genreQuery && (
                          <button
                            type="button"
                            onClick={() => setGenreQuery("")}
                            aria-label="Clear genre filter"
                            style={{ background: "transparent", border: 0, color: "rgba(255,255,255,0.7)", cursor: "pointer", padding: 0, display: "inline-flex" }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleShuffleGenre}
                        disabled={isLoadingGenre}
                        style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                        title="Shuffle a fresh set of titles"
                      >
                        <RefreshCw size={14} className={isLoadingGenre ? "cv-spin-loader" : ""} />
                        <span>Shuffle</span>
                      </button>
                    </>
                  )}
                  {(searchQuery || hasBrowseFilters) && (
                    <button
                      className="btn-secondary"
                      onClick={clearBrowseFilters}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>

              {displayedSearchResults.length > 0 ? (
                <>
                  <div className="search-results-grid">
                    {displayedSearchResults.map((movie, idx) => (
                      <MovieCard
                        key={`${movie.mediaType || (movie.isTV ? "tv" : "movie")}-${movie.id || movie.tmdbId}-${idx}`}
                        movie={movie}
                        onSelect={handleSelectMovie}
                        onPlay={handlePlay}
                        isSaved={isSaved(movie.id)}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    ))}
                  </div>
                  {!searchQuery && hasLiveDiscover && genreHasMore && (
                    <div
                      ref={genreSentinelRef}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "12px",
                        padding: "32px 0 12px",
                      }}
                    >
                      {isLoadingMoreGenre ? (
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", color: "rgba(255,255,255,0.72)", fontSize: "14px" }}>
                          <Loader2 size={20} className="cv-spin-loader" />
                          <span>Loading more {activeGenre !== "All" ? activeGenre : ""} titles...</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={loadMoreGenreTitles}
                          style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
                        >
                          <RefreshCw size={14} />
                          <span>Load more titles</span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : isSearchingGlobal || isLoadingGenre ? (
                <div className="search-loading-state" style={{ textAlign: "center", padding: "60px 20px" }}>
                  <Loader2 size={36} className="cv-spin-loader" style={{ margin: "0 auto 16px", color: "#ffffff" }} />
                  <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "15px" }}>
                    {isSearchingGlobal
                      ? `Searching worldwide cinema archives for "${searchQuery}"...`
                      : `Shuffling live ${activeGenre !== "All" ? activeGenre : ""} catalogue...`}
                  </p>
                </div>
              ) : (
                <div className="empty-state">
                  <Search size={30} />
                  <div>
                    <h3>No titles match "{searchQuery || activeGenre}"</h3>
                    <p>Try searching by movie title, actor, or genre, or reset filters.</p>
                  </div>
                  <button
                    className="btn-secondary"
                    onClick={clearBrowseFilters}
                  >
                    Reset Search
                  </button>
                </div>
              )}
            </div>
          )}

              {/* Web-series focused home rows */}
          {!searchQuery && activeGenre === "All" && activeTab === "Home" && (
            <>
              {/* Streaming Platforms / OTT Hubs */}
              <section className="movie-section ott-showcase-section" id="ott-platforms" aria-label="Streaming Platforms">
                <div className="movie-section-header">
                  <div className="movie-section-heading">
                    <div>
                      <h2 className="movie-section-title">Streaming Platforms</h2>
                      <p className="movie-section-subtitle">
                        Open any OTT hub for exclusive movies, web series, anime &amp; platform search
                      </p>
                    </div>
                    <span className="movie-section-count">{OTT_PROVIDERS.length} platforms</span>
                  </div>
                </div>

                <div className="ott-showcase-grid">
                  {OTT_PROVIDERS.map((provider) => (
                    <button
                      key={provider.slug}
                      type="button"
                      className="ott-platform-card"
                      style={{ "--ott-accent": provider.accent }}
                      onClick={() => navigate(`/ott/${provider.slug}`)}
                      aria-label={`Browse ${provider.name} movies, series and anime`}
                    >
                      <div className="ott-platform-logo-wrap">
                        <img
                          src={getOttLogoUrl(provider)}
                          alt={`${provider.name} logo`}
                          loading="eager"
                          decoding="async"
                        />
                      </div>
                      <div className="ott-platform-meta">
                        <span className="ott-platform-name">{provider.name}</span>
                        <span className="ott-platform-tagline">{provider.tagline}</span>
                      </div>
                      <ChevronRight size={18} className="ott-platform-arrow" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>

              {/* Sports Hubs */}
              <section className="movie-section ott-showcase-section sports-showcase-section" id="sports-hubs" aria-label="Sports">
                <div className="movie-section-header">
                  <div className="movie-section-heading">
                    <div>
                      <h2 className="movie-section-title">Sports</h2>
                      <p className="movie-section-subtitle">
                        Formula 1 telemetry, football, cricket, tennis &amp; live sports hubs
                      </p>
                    </div>
                    <span className="movie-section-count">
                      {SPORTS_HUBS.length} {SPORTS_HUBS.length === 1 ? "sport" : "sports"}
                    </span>
                  </div>
                </div>

                <div className="ott-showcase-grid">
                  {SPORTS_HUBS.map((sport) => {
                    const liveTagline =
                      sport.slug === "f1" && f1Preview.session
                        ? [
                            f1Preview.session.circuit,
                            f1Preview.weather?.airTemp && f1Preview.weather.airTemp !== "--"
                              ? `${f1Preview.weather.airTemp}°C ${f1Preview.weather.surface}`
                              : f1Preview.session.grandPrix,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : sport.tagline;
                    return (
                      <button
                        key={sport.slug}
                        type="button"
                        className="ott-platform-card sports-hub-card"
                        style={{ "--ott-accent": sport.accent }}
                        onClick={() => navigate(sport.route)}
                        aria-label={`Open ${sport.name} live hub`}
                      >
                        <div className="ott-platform-logo-wrap sports-logo-emblem" aria-hidden="true">
                          <span>{sport.badge}</span>
                        </div>
                        <div className="ott-platform-meta">
                          <span className="ott-platform-name">{sport.name}</span>
                          <span className="ott-platform-tagline">{liveTagline}</span>
                        </div>
                        <ChevronRight size={18} className="ott-platform-arrow" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Live News Channels */}
              <section className="movie-section ott-showcase-section" id="live-news" aria-label="Live News Channels">
                <div className="movie-section-header">
                  <div className="movie-section-heading">
                    <div>
                      <h2 className="movie-section-title">Live News Channels</h2>
                      <p className="movie-section-subtitle">
                        Choose your country to watch 24/7 official Indian &amp; international YouTube news live
                      </p>
                    </div>
                    <span className="movie-section-count">{LIVE_NEWS_CHANNELS.length} channels</span>
                  </div>
                </div>

                <div className="ott-platforms-grid">
                  {NEWS_COUNTRIES.slice(0, 8).map((country) => {
                    const count = LIVE_NEWS_CHANNELS.filter((c) => c.country === country.code).length;
                    return (
                      <button
                        key={country.code}
                        type="button"
                        className="ott-platform-card sports-hub-card"
                        style={{ "--ott-accent": country.accent }}
                        onClick={() => navigate(`/news?country=${country.code}`)}
                        aria-label={`Watch live ${country.name} news channels`}
                      >
                        <div className="ott-platform-logo sports-hub-badge" aria-hidden="true">
                          <span>{country.code}</span>
                        </div>
                        <div className="ott-platform-meta">
                          <span className="ott-platform-name">{country.name}</span>
                          <span className="ott-platform-tagline">
                            {count} live {count === 1 ? "channel" : "channels"} · {country.tagline}
                          </span>
                        </div>
                        <ChevronRight size={18} className="ott-platform-arrow" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Curated Playlists */}
              <section className="movie-section ott-showcase-section" id="curated-playlists" aria-label="Curated Playlists">
                <div className="movie-section-header">
                  <div className="movie-section-heading">
                    <div>
                      <h2 className="movie-section-title">Curated Playlists</h2>
                      <p className="movie-section-subtitle">
                        Ready-made Marvel, DC, Horror, Anime, Studio Ghibli &amp; mood collections
                      </p>
                    </div>
                    <span className="movie-section-count">{CURATED_PLAYLISTS.length} playlists</span>
                  </div>
                </div>

                <div className="curated-playlists-grid">
                  {CURATED_PLAYLISTS.map((pl) => (
                    <button
                      key={pl.slug}
                      type="button"
                      className="curated-playlist-card"
                      style={{ "--playlist-accent": pl.accent }}
                      onClick={() => navigate(`/playlist/${pl.slug}`)}
                      aria-label={`Open ${pl.name} playlist`}
                    >
                      <div className="curated-playlist-badge" aria-hidden="true">
                        <span>{pl.badge}</span>
                      </div>
                      <div className="curated-playlist-meta">
                        <div className="curated-playlist-title-row">
                          <span className="curated-playlist-name">{pl.name}</span>
                          <span className="curated-playlist-cat">{pl.category}</span>
                        </div>
                        <span className="curated-playlist-tagline">{pl.tagline}</span>
                      </div>
                      <ChevronRight size={18} className="curated-playlist-arrow" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>

              {/* Bollywood Movies Showcase */}
              {bollywoodMovies.length > 0 && (
                <div className="bollywood-home-wrap">
                  <MovieRow
                    id="bollywood-movies"
                    title="Bollywood Movies"
                    subtitle="Trending Hindi blockbusters, classics &amp; new releases — movies only"
                    movies={bollywoodMovies}
                    onSelect={handleSelectMovie}
                    onPlay={handlePlay}
                    watchlist={watchlist}
                    onToggleWatchlist={toggleWatchlist}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", padding: "0 clamp(16px, 4vw, 56px) 18px", marginTop: "-10px" }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => navigate("/bollywood")}
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", padding: "8px 16px" }}
                    >
                      <span>Explore All Bollywood</span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {continueWatchingMovies.length > 0 && (
                <MovieRow
                  id="continue-watching"
                  title="Continue Watching"
                  subtitle={`${continueWatchingMovies.length} ${continueWatchingMovies.length === 1 ? "title" : "titles"} in progress · sorted by most recently played`}
                  movies={continueWatchingMovies}
                  onSelect={handleSelectMovie}
                  onPlay={handleResume}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  isContinueWatching={true}
                  onRemoveFromContinueWatching={handleRemoveFromContinueWatching}
                  onStartOver={handleStartOver}
                />
              )}

              {/* Watchlist Quick Row if items exist */}
              {watchlistMovies.length > 0 && (
                <MovieRow
                  id="watchlist-preview"
                  title="Continue Exploring Your Watchlist"
                  subtitle="Saved titles ready for your next movie night"
                  movies={watchlistMovies}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  showCount={true}
                />
              )}

              {/* Watch Next — Multi-signal personalized engine */}
              {visibleWatchNext.length > 0 && (
                <MovieRow
                  id="watch-next"
                  title="Watch Next"
                  subtitle={[
                    tasteProfile.timeMood?.label,
                    tasteProfile.topGenres.length > 0 ? tasteProfile.topGenres.slice(0, 2).join(" & ") : null,
                    tasteProfile.preferredLanguages[0] ? tasteProfile.preferredLanguages[0].toUpperCase() : null,
                    strongRecs.matchedSimilarUsers > 0
                      ? `matched with ${strongRecs.matchedSimilarUsers} similar ${strongRecs.matchedSimilarUsers === 1 ? "viewer" : "viewers"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  movies={visibleWatchNext}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Similar to Your Watchlist */}
              {visibleSimilarWatchlist.length > 0 && (
                <MovieRow
                  id="similar-to-watchlist"
                  title="Similar to Your Watchlist"
                  subtitle={
                    strongRecs.watchlistAnchors.length > 0
                      ? `Because you saved ${strongRecs.watchlistAnchors.slice(0, 2).join(" & ")}`
                      : "Matched to your saved watchlist folders"
                  }
                  movies={visibleSimilarWatchlist}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Hidden Gems */}
              {visibleHiddenGems.length > 0 && (
                <MovieRow
                  id="hidden-gems"
                  title="Hidden Gems"
                  subtitle="Acclaimed under-the-radar picks tailored to your taste"
                  movies={visibleHiddenGems}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Short Movies Under 100 Minutes */}
              {visibleShortMovies.length > 0 && (
                <MovieRow
                  id="short-movies"
                  title="Short Movies Under 100 Minutes"
                  subtitle="Tight, punchy films you can finish tonight"
                  movies={visibleShortMovies}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Popular in Your Country */}
              {visiblePopularCountry.length > 0 && (
                <MovieRow
                  id="popular-country"
                  title={`Popular in ${userCountry.name}`}
                  subtitle={`Trending movies & series in ${userCountry.code} right now`}
                  movies={visiblePopularCountry}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* New Releases */}
              {visibleNewReleases.length > 0 && (
                <MovieRow
                  id="new-releases"
                  title="New Releases"
                  subtitle="Fresh theatrical & series premieres ranked for your taste"
                  movies={visibleNewReleases}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* You May Also Like This Actor */}
              {visibleActorItems.length > 0 && (
                <MovieRow
                  id="recommended-actors"
                  title={
                    strongRecs.actorRow?.actor?.name
                      ? `You May Also Like ${strongRecs.actorRow.actor.name}`
                      : "You May Also Like This Actor"
                  }
                  subtitle="Standout performances based on actors you follow or watch"
                  movies={visibleActorItems}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Curated Recommendations for logged-in users */}
              {user && curatedRecommendations.length > 0 && (
                <MovieRow
                  id="curated-recommendations"
                  title={`Curated for ${user.name}`}
                  subtitle="Top picks based on your recent streaming activity"
                  movies={filterSkipped(curatedRecommendations)}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={handleSkipRecommendation}
                  showCount={true}
                />
              )}

              {/* Dynamic Netflix Rows */}
              {categories.map((category, categoryIndex) => (
                <MovieRow
                  key={category.id}
                  id={category.id}
                  title={category.title}
                  subtitle={category.subtitle}
                  isTop10={category.isTop10}
                  prioritize={categoryIndex < 2}
                  movies={category.movies}
                  onSelect={handleSelectMovie}
                  onPlay={handlePlay}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  onSkip={category.isRecommendationRow ? handleSkipRecommendation : undefined}
                  showCount={true}
                />
              ))}
            </>
          )}

          {activeTab === "History" && history.length > 0 && (
            <>
              {continueWatchingMovies.length > 0 && (
                <MovieRow
                  id="history-continue"
                  title="Continue Watching"
                  movies={continueWatchingMovies}
                  onSelect={handleSelectMovie}
                  onPlay={handleResume}
                  watchlist={watchlist}
                  onToggleWatchlist={toggleWatchlist}
                  isContinueWatching={true}
                  onRemoveFromContinueWatching={handleRemoveFromContinueWatching}
                  onStartOver={handleStartOver}
                />
              )}
              <MovieRow
                id="recently-watched"
                title="Recently Watched"
                subtitle="Your latest titles are saved on this device"
                movies={sortedHistory}
                onSelect={handleSelectMovie}
                onPlay={handleResume}
                watchlist={watchlist}
                onToggleWatchlist={toggleWatchlist}
                isHistoryRow={true}
                onStartOver={handleStartOver}
                showCount
              />
              <div className="history-actions">
                <button type="button" className="btn-secondary" onClick={clearHistory}>
                  Clear watch history
                </button>
              </div>
            </>
          )}

          {activeTab === "History" && history.length === 0 && (
            <div className="empty-state">
              <Clock3 size={32} />
              <div>
                <h3>Your watch history is empty</h3>
                <p>Titles you play will appear here so you can pick them up later.</p>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* SHARE SITE LINK */}
      <div className="share-site-wrap">
        <button
          type="button"
          className="share-site-pill"
          onClick={handleShareSite}
          aria-label="Share CineVerse with a friend"
        >
          <Share2 size={16} aria-hidden="true" />
          <span aria-live="polite">{shareFeedback || "Share with a friend"}</span>
        </button>
      </div>

      {/* FOOTER */}
      <Footer />

      {/* GLASS DETAILS MODAL */}
      {selectedMovie && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseMovie();
            }
          }}
        >
          <div
            className="movie-modal glass-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <button
              className="modal-close glass-button"
              onClick={handleCloseMovie}
              aria-label="Close movie details"
            >
              <X size={20} />
            </button>

            {/* Banner with smooth glass gradient blend */}
            <div className="modal-banner-wrap">
              <img
                src={selectedMovie.backdrop || selectedMovie.poster}
                alt={`${selectedMovie.title} backdrop`}
                loading="eager"
              />
              <div className="modal-banner-fade" />
            </div>

            {/* Modal details body */}
            <div className="modal-body">
              <div className="modal-badge-row">
                <span className="section-eyebrow">
                  <CineVerseEmblem size={13} />
                  SPOTLIGHT
                </span>
                <span className="match-score">
                  {Math.min(
                    99,
                    Math.max(
                      86,
                      Math.round(
                        (parseFloat(selectedMovie.rating) || 7.5) * 8 + 24
                      )
                    )
                  )}
                  % Match
                </span>
              </div>

              <h2 id="modal-title" className="modal-title">
                {selectedMovie.title}
              </h2>

              <div className="hero-meta modal-meta">
                <span className="meta-pill">{selectedMovie.year}</span>
                <span className="meta-divider" />
                <span className="rating modal-rating">
                  <Star size={13} fill="currentColor" />
                  {selectedMovie.rating}
                </span>
                <span className="meta-divider" />
                <span className="meta-pill">{selectedMovie.duration}</span>
                <span className="quality-pill">4K ULTRA HD</span>
                <span className="quality-pill">5.1 AUDIO</span>
              </div>

              {selectedMovie.tagline && (
                <p className="modal-tagline">“{selectedMovie.tagline}”</p>
              )}

              <p className="modal-description">
                {getCleanMovieSynopsis(selectedMovie, selectedMovie.genres)}
              </p>

              {selectedMovie.cast && selectedMovie.cast.length > 0 && (
                <div className="modal-cast-preview">
                  <span className="cast-label">Starring: </span>
                  <span className="cast-names">
                    {selectedMovie.cast.slice(0, 5).map((c) => c.name).join(", ")}
                  </span>
                </div>
              )}

              {/* Styled Glass Tags */}
              <div className="modal-tags">
                {(selectedMovie.genres && selectedMovie.genres.length > 0
                  ? selectedMovie.genres
                  : selectedMovie.tags || []
                ).map((genre) => (
                  <span key={genre} className="glass-tag">
                    {genre}
                  </span>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="modal-actions">
                {(() => {
                  const hist = history.find(
                    (h) => String(h.tmdbId || h.id) === String(selectedMovie.id)
                  );
                  const isTv = Boolean(selectedMovie.mediaType === "tv" || selectedMovie.isTV);
                  const hasProgress = hist && !hist.completed;
                  return (
                    <button
                      className="btn-primary"
                      onClick={() => handlePlay(selectedMovie, hist?.season, hist?.episode)}
                    >
                      <Play size={18} fill="currentColor" />
                      {hasProgress
                        ? isTv
                          ? `Continue Watching (S${hist.season || 1}:E${hist.episode || 1})`
                          : "Continue Watching"
                        : "Watch Now"}
                    </button>
                  );
                })()}

                <button
                  className="btn-secondary"
                  onClick={() => {
                    const isTv = Boolean(selectedMovie.mediaType === "tv" || selectedMovie.isTV);
                    navigate(`/movie/${selectedMovie.id}${isTv ? "?type=tv" : ""}`, {
                      state: { mediaType: isTv ? "tv" : "movie", isTV: isTv },
                    });
                  }}
                >
                  <Info size={18} />
                  View Full Details
                </button>

                <button
                  className="btn-secondary"
                  onClick={() => openListPicker(selectedMovie)}
                >
                  {isSaved(selectedMovie.id) ? (
                    <Check size={18} />
                  ) : (
                    <Plus size={18} />
                  )}
                  {isSaved(selectedMovie.id)
                    ? "Saved in Lists"
                    : "Save to List"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CLASSIC VIDEO PLAYER WITH RIGHT-EDGE SIDEBAR */}
      {(playerMovie || (isStreamingQuery && !isPlayerClosedByUserRef.current)) && (
        <div className={`player-overlay ${lightsOff ? "lights-off" : ""}`}>
          <div className="player-header">
            <div className="player-header-title-block">
              <span className="section-eyebrow">NOW PLAYING</span>
              <h2>{playerMovie?.title || "Resuming playback..."}</h2>
            </div>
            <div className="player-header-actions">
              <button
                type="button"
                className={`lights-toggle-btn ${lightsOff ? "active" : ""}`}
                onClick={() => setLightsOff((prev) => !prev)}
                aria-label={lightsOff ? "Turn lights on" : "Turn lights off"}
                title={lightsOff ? "Lights On" : "Lights Off"}
              >
                <Lightbulb size={16} />
                <span>{lightsOff ? "Lights On" : "Lights Off"}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={handleClosePlayer}
                aria-label="Close video player"
              >
                <X size={24} />
              </button>
            </div>
          </div>

          <div className="player-content">
            <div className="player-window">
              {playerMovie ? (
                <CineStreamPlayer
                  media={{
                    ...playerMovie,
                    season: playerSeason,
                    episode: playerEpisode,
                    isTV: Boolean(playerMovie.mediaType === "tv" || playerMovie.isTV),
                  }}
                  onClose={handleClosePlayer}
                  onProgress={handlePlayerProgress}
                  onStartOver={(activeMedia, ep) => {
                    startOver(activeMedia || playerMovie, ep);
                    setPlayerMovie((prev) =>
                      prev
                        ? {
                            ...prev,
                            currentTime: 0,
                            progressPercent: 0,
                            completed: false,
                            resumePlayback: false,
                          }
                        : prev
                    );
                  }}
                  recommendations={streamRecommendations}
                  onSelectRecommendation={handlePlay}
                  seasons={playerSeasons}
                  episodes={playerEpisodes}
                  onSeasonChange={(newSeason) => {
                    setPlayerSeason(newSeason);
                    setPlayerEpisode(1);
                    const updatedMedia = {
                      ...playerMovie,
                      season: newSeason,
                      episode: 1,
                      currentTime: 0,
                      progressPercent: 0,
                      completed: false,
                      resumePlayback: false,
                    };
                    recordPlay(updatedMedia, { season: newSeason, episode: 1, resetProgress: true });
                    setPlayerMovie(updatedMedia);
                    try {
                      sessionStorage.setItem("cineverse_current_stream", JSON.stringify(updatedMedia));
                    } catch {}
                    setSearchParams((prev) => {
                      const next = new URLSearchParams(prev);
                      next.set("season", String(newSeason));
                      next.set("episode", "1");
                      return next;
                    }, { replace: true });
                  }}
                  onEpisodeChange={(newEpisode) => {
                    setPlayerEpisode(newEpisode);
                    const updatedMedia = {
                      ...playerMovie,
                      season: playerSeason,
                      episode: newEpisode,
                      currentTime: 0,
                      progressPercent: 0,
                      completed: false,
                      resumePlayback: false,
                    };
                    recordPlay(updatedMedia, { season: playerSeason, episode: newEpisode, resetProgress: true });
                    setPlayerMovie(updatedMedia);
                    try {
                      sessionStorage.setItem("cineverse_current_stream", JSON.stringify(updatedMedia));
                    } catch {}
                    setSearchParams((prev) => {
                      const next = new URLSearchParams(prev);
                      next.set("episode", String(newEpisode));
                      return next;
                    }, { replace: true });
                  }}
                />
              ) : (
                <div className="player-stream-restoring">
                  <Loader2 size={40} className="cv-spin-loader" />
                  <h3>Resuming playback...</h3>
                  <p>Connecting to secure stream servers</p>
                </div>
              )}
            </div>
            {playerMovie && (
              <StreamRecommendations
                movies={streamRecommendations}
                currentMovie={playerMovie}
                onPlay={handlePlay}
                isSaved={isSaved}
                onToggleWatchlist={toggleWatchlist}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Home;
