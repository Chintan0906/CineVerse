require("../src/dnsConfig");

const BASE_URL = "https://api.tmdb.org/3";
const FALLBACK_BASE_URL = "https://api.themoviedb.org/3";
const IMAGE_BASE_URL = "https://image.tmdb.org/t/p";

function pickBestEnglishTrailer(videos = []) {
  if (!Array.isArray(videos) || videos.length === 0) return null;

  const yt = videos.filter((v) => v && v.site === "YouTube" && v.key);
  if (yt.length === 0) return null;

  const isTrailerOrTeaser = (v) => v.type === "Trailer" || v.type === "Teaser";
  const candidates = yt.filter(isTrailerOrTeaser);
  const pool = candidates.length > 0 ? candidates : yt;

  // Strictly prefer English-language videos when any exist
  const englishPool = pool.filter((v) => v.iso_639_1 === "en");
  const finalPool = englishPool.length > 0 ? englishPool : pool;

  const score = (v) => {
    let s = 0;
    if (v.iso_639_1 === "en") s += 1000;
    else if (!v.iso_639_1) s += 100;
    if (v.iso_3166_1 === "US") s += 40;
    else if (v.iso_3166_1 === "GB") s += 30;
    if (v.type === "Trailer") s += 500;
    else if (v.type === "Teaser") s += 200;
    if (v.official === true) s += 120;
    const name = String(v.name || "");
    if (/\bofficial\s*(final\s*)?trailer\b/i.test(name)) s += 80;
    else if (/\btrailer\b/i.test(name)) s += 40;
    if (/\b(tv spot|spot|promo|featurette|behind the scenes|clip|dub|hindi|chinese|cantonese|mandarin)\b/i.test(name)) {
      s -= 300;
    }
    if (Number(v.size) >= 1080) s += 15;
    return s;
  };

  const sorted = [...finalPool].sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return String(b.published_at || "").localeCompare(String(a.published_at || ""));
  });

  const best = sorted[0];
  if (!best || (best.type !== "Trailer" && best.type !== "Teaser")) return null;
  return best;
}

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

// TMDB Genre ID to Name mapping (Movies & TV)
const TMDB_GENRES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  // TV-specific genres
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

// Simple in-memory cache for ultra-fast Netflix browsing
const cache = {
  data: null,
  timestamp: 0,
  ttl: 15 * 60 * 1000, // 15 minutes
};
const reelsVideoCache = new Map();
const reelsVideoInFlight = new Map();

async function tmdbRequest(endpoint, params = {}) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error("TMDB_API_KEY is not defined in environment variables");
  }

  const tryFetch = async (baseUrl) => {
    const url = new URL(`${baseUrl}${endpoint}`);
    url.searchParams.set("api_key", apiKey);

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, value);
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!response.ok) {
        throw new Error(`TMDB request failed: ${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    return await tryFetch(BASE_URL);
  } catch (err) {
    return await tryFetch(FALLBACK_BASE_URL);
  }
}

function normalizeMovie(movie, extraProps = {}) {
  // Extract genres from genre_ids or genres array
  let genres = [];
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    genres = movie.genres.map((g) => (typeof g === "string" ? g : g.name)).filter(Boolean);
  } else if (Array.isArray(movie.genre_ids) && movie.genre_ids.length > 0) {
    genres = movie.genre_ids.map((id) => TMDB_GENRES[id]).filter(Boolean);
  }

  if (genres.length === 0 && extraProps.defaultGenre) {
    genres = [extraProps.defaultGenre];
  }
  if (genres.length === 0) {
    genres = ["Cinema"];
  }

  const year = (movie.release_date || movie.first_air_date || "").slice(0, 4) || "2024";

  // Determine if this is a TV show or movie
  const mediaType = extraProps.media_type || movie.media_type || (movie.first_air_date ? "tv" : "movie");
  const isTV = mediaType === "tv";

  // Compute a realistic runtime or format existing runtime
  let duration = "";
  if (movie.runtime) {
    const hours = Math.floor(movie.runtime / 60);
    const mins = movie.runtime % 60;
    duration = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  } else if (isTV && movie.episode_run_time && movie.episode_run_time.length > 0) {
    // For TV shows, show episode runtime
    duration = `${movie.episode_run_time[0]}m/ep`;
  } else if (isTV && movie.number_of_seasons) {
    // Show number of seasons for TV shows
    duration = `${movie.number_of_seasons} Season${movie.number_of_seasons > 1 ? 's' : ''}`;
  } else {
    // Estimate runtime based on id hash for consistent display
    const seed = Math.abs(Number(movie.id) || 120);
    const estMins = 95 + (seed % 45);
    duration = isTV ? "TV Series" : `${Math.floor(estMins / 60)}h ${estMins % 60}m`;
  }

  const rating =
    movie.vote_average != null && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : "7.8";

  // High quality images with fallbacks
  const poster = movie.poster_path
    ? `${IMAGE_BASE_URL}/w500${movie.poster_path}`
    : "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500&q=80";

  const backdrop = movie.backdrop_path
    ? `${IMAGE_BASE_URL}/original${movie.backdrop_path}`
    : movie.poster_path
    ? `${IMAGE_BASE_URL}/original${movie.poster_path}`
    : "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=1600&q=80";

  const idStr = String(movie.id || "");
  let description = movie.overview || "";
  if (!description || description.trim().length < 15 || description.toLowerCase().includes("cineverse")) {
    if (KNOWN_MOVIE_SYNOPSES[idStr]) {
      description = KNOWN_MOVIE_SYNOPSES[idStr];
    } else {
      const titleLower = String(movie.title || movie.name || "").toLowerCase();
      if (titleLower.includes("dune") && (titleLower.includes("three") || titleLower.includes("3") || titleLower.includes("messiah"))) {
        description = KNOWN_MOVIE_SYNOPSES["1170608"];
      } else if (titleLower.includes("spider-man") && titleLower.includes("brand new day")) {
        description = KNOWN_MOVIE_SYNOPSES["969681"];
      } else if (titleLower.includes("beyond the spider-verse")) {
        description = KNOWN_MOVIE_SYNOPSES["569094"];
      } else if (titleLower.includes("secret wars")) {
        description = KNOWN_MOVIE_SYNOPSES["1022789"];
      } else if (titleLower.includes("doomsday")) {
        description = KNOWN_MOVIE_SYNOPSES["1003596"];
      } else if (titleLower.includes("tron") && titleLower.includes("ares")) {
        description = KNOWN_MOVIE_SYNOPSES["601467"];
      } else if (titleLower.includes("avatar") && titleLower.includes("ash")) {
        description = KNOWN_MOVIE_SYNOPSES["83533"];
      } else if (titleLower.includes("brave new world")) {
        description = KNOWN_MOVIE_SYNOPSES["823464"];
      } else if (titleLower.includes("thunderbolts")) {
        description = KNOWN_MOVIE_SYNOPSES["774370"];
      } else if (titleLower.includes("final reckoning")) {
        description = KNOWN_MOVIE_SYNOPSES["575265"];
      } else {
        const gStr = genres.slice(0, 2).join(" & ");
        const titleName = movie.title || movie.name || "This title";
        description = `${titleName} is an acclaimed ${gStr} story exploring high-stakes conflict, profound emotional journeys, and celebrated cinematic storytelling.`;
      }
    }
  }

  return {
    id: String(movie.id),
    tmdbId: movie.id,
    popularity: Number(movie.popularity) || 0,
    voteCount: Number(movie.vote_count) || 0,
    title: movie.title || movie.name || "Untitled",
    year,
    rating,
    genre: genres[0] || "Cinema",
    genres,
    duration,
    originalLanguage: movie.original_language || "",
    runtimeMinutes: Number(movie.runtime) || 0,
    description,
    overview: description,
    poster,
    backdrop,
    logo: "",
    mediaType: isTV ? "tv" : "movie",
    isTV,
    featured: extraProps.featured ?? false,
    trending: extraProps.trending ?? false,
    tags: genres.map((g) => g.toLowerCase()),
    playback: {
      type: "sample",
      url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    },
    ...extraProps,
  };
}

// Dedicated fetchers for TV Shows
async function getTrendingTVShows() {
  const data = await tmdbRequest("/trending/tv/week");
  return (data.results || []).map((show) =>
    normalizeMovie(show, { trending: true, media_type: "tv" })
  );
}

async function getPopularTVShows() {
  const data = await tmdbRequest("/tv/popular");
  return (data.results || []).map((show) =>
    normalizeMovie(show, { media_type: "tv" })
  );
}

async function getTopRatedTVShows() {
  const data = await tmdbRequest("/tv/top_rated");
  return (data.results || []).map((show) =>
    normalizeMovie(show, { media_type: "tv" })
  );
}

async function getAiringTVShows() {
  const data = await tmdbRequest("/tv/on_the_air");
  return (data.results || []).map((show) =>
    normalizeMovie(show, { media_type: "tv" })
  );
}

async function getTVShowsByGenre(genreId, genreName) {
  const data = await tmdbRequest("/discover/tv", {
    with_genres: genreId,
    sort_by: "popularity.desc",
    "vote_count.gte": 50,
  });
  return (data.results || []).map((show) =>
    normalizeMovie(show, { defaultGenre: genreName, media_type: "tv" })
  );
}

async function searchMultimedia(query) {
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) return [];

  try {
    // 1. Try TMDB /search/multi
    const data = await tmdbRequest("/search/multi", {
      query: cleanQuery,
      include_adult: false,
    });

    const items = [];
    const seenIds = new Set();

    for (const item of data.results || []) {
      if (item.media_type === "movie" || item.media_type === "tv") {
        const normalized = normalizeMovie(item, { media_type: item.media_type });
        const key = normalized ? `${normalized.mediaType}:${normalized.id}` : "";
        if (normalized && !seenIds.has(key)) {
          seenIds.add(key);
          items.push(normalized);
        }
      } else if (item.media_type === "person" && Array.isArray(item.known_for)) {
        for (const work of item.known_for) {
          if (work.media_type === "movie" || work.media_type === "tv") {
            const normalized = normalizeMovie(work, { media_type: work.media_type });
            const key = normalized ? `${normalized.mediaType}:${normalized.id}` : "";
            if (normalized && !seenIds.has(key)) {
              seenIds.add(key);
              items.push(normalized);
            }
          }
        }
      }
    }

    if (items.length > 0) return items;
  } catch (err) {
    console.warn("TMDB search fallback to OMDB:", err.message);
  }

  // 2. Try OMDB API fallback
  try {
    const omdbKey = process.env.OMDB_API_KEY;
    if (omdbKey) {
      const omdbRes = await fetch(`https://www.omdbapi.com/?apikey=${omdbKey}&s=${encodeURIComponent(cleanQuery)}`);
    if (omdbRes.ok) {
      const omdbData = await omdbRes.json();
      if (omdbData.Response === "True" && Array.isArray(omdbData.Search)) {
        return omdbData.Search
          .filter((item) => item.Type === "movie" || item.Type === "series")
          .map((item) => {
            const isTV = item.Type === "series";
            const year = (item.Year || "").slice(0, 4) || "2024";
            const poster = item.Poster && item.Poster !== "N/A"
              ? item.Poster
              : "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=500&q=80";
            return {
              id: item.imdbID,
              tmdbId: item.imdbID,
              imdbId: item.imdbID,
              popularity: 10,
              title: item.Title,
              year,
              rating: "7.8",
              genre: isTV ? "TV Series" : "Cinema",
              genres: [isTV ? "TV Series" : "Cinema"],
              duration: isTV ? "TV Series" : "2h 10m",
              description: `${item.Title} is an acclaimed ${isTV ? "series" : "movie"} released in ${year}.`,
              overview: `${item.Title} is an acclaimed ${isTV ? "series" : "movie"} released in ${year}.`,
              poster,
              backdrop: poster,
              logo: "",
              mediaType: isTV ? "tv" : "movie",
              isTV,
              featured: false,
              trending: false,
              tags: ["cinema", isTV ? "series" : "movie"],
            };
          });
      }
    }
  }
  } catch (_) {}

  return [];
}

async function getTVShowDetails(id) {
  try {
    const details = await tmdbRequest(`/tv/${id}`, {
      append_to_response: "credits,videos,similar,season/1",
      include_video_language: "en,null",
    });

    const normalized = normalizeMovie(details, { media_type: "tv" });

    // Format top cast members
    const cast = (details.credits?.cast || []).slice(0, 12).map((actor) => ({
      id: actor.id,
      name: actor.name,
      character: actor.character,
      profile: actor.profile_path
        ? `${IMAGE_BASE_URL}/w185${actor.profile_path}`
        : "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
    }));

    // Find official English trailer from TMDB
    const trailerVideo = pickBestEnglishTrailer(details.videos?.results);

    const trailerUrl = trailerVideo
      ? `https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=0`
      : null;

    // Similar shows
    const similar = (details.similar?.results || [])
      .slice(0, 12)
      .map((show) => normalizeMovie(show, { media_type: "tv" }));

    // Season 1 episodes bundled in the same TMDB call
    const rawSeason1 = details["season/1"]?.episodes || [];
    const season1Episodes = rawSeason1.map((ep) => ({
      id: ep.id || `s1e${ep.episode_number}`,
      name: ep.name || `Episode ${ep.episode_number}`,
      episodeNumber: ep.episode_number,
      episode_number: ep.episode_number,
      seasonNumber: 1,
      season_number: 1,
      overview: ep.overview || `Episode ${ep.episode_number} of Season 1.`,
      still: ep.still_path ? `${IMAGE_BASE_URL}/w500${ep.still_path}` : "",
      still_path: ep.still_path ? `${IMAGE_BASE_URL}/w500${ep.still_path}` : "",
      rating: ep.vote_average ? Number(ep.vote_average).toFixed(1) : "8.0",
      vote_average: ep.vote_average || 8.0,
      runtime: ep.runtime || 45,
      airDate: ep.air_date || "",
      air_date: ep.air_date || "",
    }));

    return {
      ...normalized,
      tagline: details.tagline || "",
      status: details.status || "Returning",
      voteCount: details.vote_count || 0,
      numberOfSeasons: details.number_of_seasons || 0,
      numberOfEpisodes: details.number_of_episodes || 0,
      seasons: details.seasons || [],
      season1Episodes,
      cast,
      trailerUrl,
      trailerKey: trailerVideo?.key || null,
      similar,
    };
  } catch (error) {
    throw new Error(`TV show not found: ${id}`);
  }
}

const seasonCache = new Map();
const SEASON_CACHE_TTL = 30 * 60 * 1000;

async function getTVSeasonEpisodes(showId, seasonNumber) {
  const key = `${showId}_s${seasonNumber}`;
  const cached = seasonCache.get(key);
  if (cached && Date.now() - cached.timestamp < SEASON_CACHE_TTL) {
    return cached.episodes;
  }

  const season = await tmdbRequest(`/tv/${showId}/season/${seasonNumber}`);
  const episodes = (season.episodes || []).map((episode) => {
    const epNum = Number(episode.episode_number || 1);
    const still = episode.still_path ? `${IMAGE_BASE_URL}/w500${episode.still_path}` : "";
    return {
      id: episode.id || `s${seasonNumber}e${epNum}`,
      name: episode.name || `Episode ${epNum}`,
      episodeNumber: epNum,
      episode_number: epNum,
      seasonNumber: Number(episode.season_number ?? seasonNumber),
      season_number: Number(episode.season_number ?? seasonNumber),
      overview: episode.overview || "",
      still,
      still_path: still,
      airDate: episode.air_date || "",
      rating: episode.vote_average || 0,
      runtime: episode.runtime || 0,
    };
  });

  if (episodes.length > 0) {
    seasonCache.set(key, { episodes, timestamp: Date.now() });
  }
  return episodes;
}

// Dedicated fetchers for Movies
async function getTrendingMovies() {
  const data = await tmdbRequest("/trending/movie/week");
  return (data.results || []).map((m) =>
    normalizeMovie(m, { trending: true, media_type: "movie" })
  );
}

async function getPopularMovies() {
  const data = await tmdbRequest("/movie/popular");
  return (data.results || []).map((m) => normalizeMovie(m, { media_type: "movie" }));
}

async function getTopRatedMovies() {
  const data = await tmdbRequest("/movie/top_rated");
  return (data.results || []).map((m) => normalizeMovie(m, { media_type: "movie" }));
}

async function getUpcomingMovies() {
  const data = await tmdbRequest("/movie/now_playing");
  return (data.results || []).map((m) => normalizeMovie(m, { media_type: "movie" }));
}

// Proper TMDB numeric genre mappings for Movies & TV (no mis-mapping Romance -> plain Drama)
const GENRE_MAP = {
  action: { movieId: 28, tvId: 10759, name: "Action", aliases: ["action", "action & adventure"] },
  adventure: { movieId: 12, tvId: 10759, name: "Adventure", aliases: ["adventure", "action & adventure"] },
  animation: { movieId: 16, tvId: 16, name: "Animation", aliases: ["animation", "anime"] },
  anime: { movieId: 16, tvId: 16, name: "Animation", aliases: ["animation", "anime"] },
  comedy: { movieId: 35, tvId: 35, name: "Comedy", aliases: ["comedy"] },
  crime: { movieId: 80, tvId: 80, name: "Crime", aliases: ["crime"] },
  documentary: { movieId: 99, tvId: 99, name: "Documentary", aliases: ["documentary"] },
  drama: { movieId: 18, tvId: 18, name: "Drama", aliases: ["drama"] },
  family: { movieId: 10751, tvId: 10751, name: "Family", aliases: ["family"] },
  fantasy: { movieId: 14, tvId: 10765, name: "Fantasy", aliases: ["fantasy", "sci-fi & fantasy"] },
  history: { movieId: 36, tvId: 10768, name: "History", aliases: ["history", "war & politics"] },
  horror: { movieId: 27, tvId: null, name: "Horror", aliases: ["horror"] },
  music: { movieId: 10402, tvId: 10402, name: "Music", aliases: ["music", "musical"] },
  musical: { movieId: 10402, tvId: 10402, name: "Music", aliases: ["music", "musical"] },
  mystery: { movieId: 9648, tvId: 9648, name: "Mystery", aliases: ["mystery"] },
  romance: { movieId: 10749, tvId: 10749, name: "Romance", aliases: ["romance"] },
  "sci-fi": { movieId: 878, tvId: 10765, name: "Sci-Fi", aliases: ["sci-fi", "science fiction", "sci-fi & fantasy"] },
  "science fiction": { movieId: 878, tvId: 10765, name: "Sci-Fi", aliases: ["sci-fi", "science fiction", "sci-fi & fantasy"] },
  scifi: { movieId: 878, tvId: 10765, name: "Sci-Fi", aliases: ["sci-fi", "science fiction", "sci-fi & fantasy"] },
  thriller: { movieId: 53, tvId: null, name: "Thriller", aliases: ["thriller"] },
  war: { movieId: 10752, tvId: 10768, name: "War", aliases: ["war", "war & politics"] },
  western: { movieId: 37, tvId: 37, name: "Western", aliases: ["western"] },
};

function matchesGenreAliases(movieGenres = [], genreKey, genreInfo) {
  const aliases = genreInfo?.aliases || [genreKey];
  return movieGenres.some((g) => {
    const low = String(g || "").toLowerCase().trim();
    return aliases.some((alias) => low === alias || low.includes(alias));
  });
}

function qualityPopularScore(item) {
  const votes = Math.max(10, Number(item?.voteCount) || 40);
  const rating = parseFloat(item?.rating) || 6.5;
  const pop = Math.min(Number(item?.popularity) || 0, 120);
  return Math.log10(votes) * 28 + rating * 6 + pop * 0.25;
}

async function discoverByGenre(genreName) {
  const key = String(genreName || "").toLowerCase().trim();
  const genreInfo = GENRE_MAP[key];

  let catalogueMatches = [];
  try {
    const catalogue = await getNetflixCatalogue();
    catalogueMatches = (catalogue.allMovies || []).filter(
      (m) =>
        matchesGenreAliases(m.genres || [], key, genreInfo) &&
        (Number(m.voteCount) || 0) >= 250
    );
  } catch (_) {}

  if (!genreInfo) {
    return catalogueMatches;
  }

  try {
    const isRomanceOrHorror = key === "romance" || key === "horror" || key === "thriller";
    const movieMinVotes = isRomanceOrHorror ? 500 : 250;
    const tvMinVotes = key === "romance" ? 30 : 80;

    const [moviePop1, moviePop2, movieTop1, tvPop1] = await Promise.all([
      tmdbRequest("/discover/movie", {
        with_genres: genreInfo.movieId,
        sort_by: "popularity.desc",
        "vote_count.gte": movieMinVotes,
        page: 1,
      }).catch(() => ({ results: [] })),
      tmdbRequest("/discover/movie", {
        with_genres: genreInfo.movieId,
        sort_by: "popularity.desc",
        "vote_count.gte": movieMinVotes,
        page: 2,
      }).catch(() => ({ results: [] })),
      tmdbRequest("/discover/movie", {
        with_genres: genreInfo.movieId,
        sort_by: "vote_average.desc",
        "vote_count.gte": 1500,
        page: 1,
      }).catch(() => ({ results: [] })),
      genreInfo.tvId
        ? tmdbRequest("/discover/tv", {
            with_genres: genreInfo.tvId,
            sort_by: "popularity.desc",
            "vote_count.gte": tvMinVotes,
            page: 1,
          }).catch(() => ({ results: [] }))
        : Promise.resolve({ results: [] }),
    ]);

    const moviesList = [
      ...(moviePop1.results || []),
      ...(movieTop1.results || []),
      ...(moviePop2.results || []),
    ]
      .filter((m) => m && m.poster_path)
      .map((m) => normalizeMovie(m, { defaultGenre: genreInfo.name, media_type: "movie" }));

    const tvList = (tvPop1.results || [])
      .filter((t) => t && t.poster_path)
      .map((t) => normalizeMovie(t, { defaultGenre: genreInfo.name, media_type: "tv" }));

    const combined = dedupeByTypeAndId([...moviesList, ...tvList, ...catalogueMatches]);
    combined.sort((a, b) => qualityPopularScore(b) - qualityPopularScore(a));
    return combined;
  } catch (error) {
    console.error("discoverByGenre error:", error.message);
    return catalogueMatches;
  }
}

async function getMoviesByGenre(genreId, genreName) {
  const data = await tmdbRequest("/discover/movie", {
    with_genres: genreId,
    sort_by: "popularity.desc",
    "vote_count.gte": 50,
  });
  return (data.results || []).map((m) =>
    normalizeMovie(m, { defaultGenre: genreName, media_type: "movie" })
  );
}

async function searchMovies(query) {
  const data = await tmdbRequest("/search/movie", {
    query,
    include_adult: false,
  });
  return (data.results || []).map((m) => normalizeMovie(m, { media_type: "movie" }));
}

async function getMovieDetails(id) {
  try {
    const details = await tmdbRequest(`/movie/${id}`, {
      append_to_response: "credits,videos,similar",
      include_video_language: "en,null",
    });

    const normalized = normalizeMovie(details);

    // Format top cast members
    const cast = (details.credits?.cast || []).slice(0, 12).map((actor) => ({
      id: actor.id,
      name: actor.name,
      character: actor.character,
      profile: actor.profile_path
        ? `${IMAGE_BASE_URL}/w185${actor.profile_path}`
        : "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
    }));

    // Find official English trailer from TMDB
    const trailerVideo = pickBestEnglishTrailer(details.videos?.results);

    const trailerUrl = trailerVideo
      ? `https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=0`
      : null;

    // Similar movies
    const similar = (details.similar?.results || [])
      .slice(0, 12)
      .map((m) => normalizeMovie(m));

    return {
      ...normalized,
      tagline: details.tagline || "",
      budget: details.budget ? `$${(details.budget / 1000000).toFixed(1)}M` : null,
      revenue: details.revenue ? `$${(details.revenue / 1000000).toFixed(1)}M` : null,
      status: details.status || "Released",
      voteCount: details.vote_count || 0,
      cast,
      trailerUrl,
      trailerKey: trailerVideo?.key || null,
      similar,
    };
  } catch {
    const result = await tmdbRequest(`/find/${id}`, {
      external_source: "imdb_id",
    });
    const movie = result.movie_results?.[0];
    if (!movie) throw new Error(`Movie not found: ${id}`);
    return getMovieDetails(movie.id);
  }
}

const FRANCHISE_ROOT_PATTERNS = [
  { regex: /\bspider[\s-]*man\b|\bspider[\s-]*verse\b/i, query: "Spider-Man", tokens: ["spider"] },
  { regex: /\bbatman\b|\bdark knight\b/i, query: "Batman", tokens: ["batman", "dark knight"] },
  { regex: /\bsuperman\b|\bman of steel\b/i, query: "Superman", tokens: ["superman", "man of steel"] },
  { regex: /\biron[\s-]*man\b/i, query: "Iron Man", tokens: ["iron man"] },
  { regex: /\bcaptain america\b/i, query: "Captain America", tokens: ["captain america"] },
  { regex: /\bavengers\b/i, query: "Avengers", tokens: ["avengers"] },
  { regex: /\bx[\s-]*men\b/i, query: "X-Men", tokens: ["x men", "x-men"] },
  { regex: /\bdeadpool\b/i, query: "Deadpool", tokens: ["deadpool"] },
  { regex: /\bwolverine\b/i, query: "Wolverine", tokens: ["wolverine", "logan"] },
  { regex: /\bvenom\b/i, query: "Venom", tokens: ["venom"] },
  { regex: /\bthor\b/i, query: "Thor", tokens: ["thor"] },
  { regex: /\bguardians of the galaxy\b/i, query: "Guardians of the Galaxy", tokens: ["guardians of the galaxy"] },
  { regex: /\bblack panther\b/i, query: "Black Panther", tokens: ["black panther"] },
  { regex: /\bdoctor strange\b/i, query: "Doctor Strange", tokens: ["doctor strange"] },
  { regex: /\bant[\s-]*man\b/i, query: "Ant-Man", tokens: ["ant man", "ant-man"] },
  { regex: /\bfantastic four\b/i, query: "Fantastic Four", tokens: ["fantastic four"] },
  { regex: /\bharry potter\b|\bfantastic beasts\b/i, query: "Harry Potter", tokens: ["harry potter", "fantastic beasts"] },
  { regex: /\bstar wars\b/i, query: "Star Wars", tokens: ["star wars"] },
  { regex: /\blord of the rings\b|\bthe hobbit\b/i, query: "Lord of the Rings", tokens: ["lord of the rings", "hobbit"] },
  { regex: /\btransformers\b/i, query: "Transformers", tokens: ["transformers"] },
  { regex: /\bfast (?:&|and) furious\b|\bfast x\b|\b2 fast 2 furious\b|\bthe fast and the furious\b/i, query: "Fast & Furious", tokens: ["fast", "furious"] },
  { regex: /\bjurassic (?:park|world)\b/i, query: "Jurassic", tokens: ["jurassic"] },
  { regex: /\bmission:?\s*impossible\b/i, query: "Mission: Impossible", tokens: ["mission impossible"] },
  { regex: /\bjohn wick\b/i, query: "John Wick", tokens: ["john wick"] },
  { regex: /\bthe matrix\b|\bmatrix\b/i, query: "The Matrix", tokens: ["matrix"] },
  { regex: /\bterminator\b/i, query: "Terminator", tokens: ["terminator"] },
  { regex: /\bpirates of the caribbean\b/i, query: "Pirates of the Caribbean", tokens: ["pirates of the caribbean"] },
  { regex: /\bplanet of the apes\b/i, query: "Planet of the Apes", tokens: ["planet of the apes"] },
  { regex: /\bindiana jones\b/i, query: "Indiana Jones", tokens: ["indiana jones"] },
  { regex: /\bmad max\b|\bfuriosa\b/i, query: "Mad Max", tokens: ["mad max", "furiosa"] },
  { regex: /\bdune\b/i, query: "Dune", tokens: ["dune"] },
  { regex: /\bavatar\b/i, query: "Avatar", tokens: ["avatar"] },
  { regex: /\btoy story\b/i, query: "Toy Story", tokens: ["toy story"] },
  { regex: /\bshrek\b/i, query: "Shrek", tokens: ["shrek"] },
  { regex: /\bdespicable me\b|\bminions\b/i, query: "Despicable Me", tokens: ["despicable me", "minions"] },
  { regex: /\bkung fu panda\b/i, query: "Kung Fu Panda", tokens: ["kung fu panda"] },
  { regex: /\bhow to train your dragon\b/i, query: "How to Train Your Dragon", tokens: ["how to train your dragon"] },
  { regex: /\bhunger games\b/i, query: "The Hunger Games", tokens: ["hunger games"] },
  { regex: /\bmaze runner\b/i, query: "Maze Runner", tokens: ["maze runner"] },
  { regex: /\bconjuring\b|\bannabelle\b|\bthe nun\b/i, query: "The Conjuring", tokens: ["conjuring", "annabelle"] },
  { regex: /\bghostbusters\b/i, query: "Ghostbusters", tokens: ["ghostbusters"] },
  { regex: /\bmen in black\b/i, query: "Men in Black", tokens: ["men in black"] },
  { regex: /\bback to the future\b/i, query: "Back to the Future", tokens: ["back to the future"] },
  { regex: /\btop gun\b/i, query: "Top Gun", tokens: ["top gun"] },
  { regex: /\bgladiator\b/i, query: "Gladiator", tokens: ["gladiator"] },
  { regex: /\binside out\b/i, query: "Inside Out", tokens: ["inside out"] },
  { regex: /\bfrozen\b/i, query: "Frozen", tokens: ["frozen"] },
  { regex: /\bthe incredibles\b|\bincredibles\b/i, query: "The Incredibles", tokens: ["incredibles"] },
  { regex: /\bgodzilla\b/i, query: "Godzilla", tokens: ["godzilla"] },
  { regex: /\bbreaking bad\b|\bbetter call saul\b/i, query: "Breaking Bad", tokens: ["breaking bad", "better call saul"] },
  { regex: /\bgame of thrones\b|\bhouse of the dragon\b/i, query: "Game of Thrones", tokens: ["game of thrones", "house of the dragon"] },
  { regex: /\bthe walking dead\b/i, query: "The Walking Dead", tokens: ["walking dead"] },
  { regex: /\bstranger things\b/i, query: "Stranger Things", tokens: ["stranger things"] },
  { regex: /\bpeaky blinders\b/i, query: "Peaky Blinders", tokens: ["peaky blinders"] },
  { regex: /\bdragon ball\b/i, query: "Dragon Ball", tokens: ["dragon ball"] },
  { regex: /\bnaruto\b/i, query: "Naruto", tokens: ["naruto"] },
  { regex: /\bone piece\b/i, query: "One Piece", tokens: ["one piece"] },
  { regex: /\battack on titan\b/i, query: "Attack on Titan", tokens: ["attack on titan"] },
  { regex: /\bdemon slayer\b/i, query: "Demon Slayer", tokens: ["demon slayer"] },
  { regex: /\bjujutsu kaisen\b/i, query: "Jujutsu Kaisen", tokens: ["jujutsu kaisen"] },
  { regex: /\bjames bond\b/i, query: "James Bond", tokens: ["james bond", "007"] },
  { regex: /\bcreed\b|\brocky\b/i, query: "Creed", tokens: ["creed", "rocky"] },
  { regex: /\bsonic the hedgehog\b/i, query: "Sonic the Hedgehog", tokens: ["sonic the hedgehog"] },
  { regex: /\bscream\b/i, query: "Scream", tokens: ["scream"] },
  { regex: /\bdead space\b/i, query: "Dead Space", tokens: ["dead space"] },
  { regex: /\bwicked\b/i, query: "Wicked", tokens: ["wicked"] },
  { regex: /\bpaddington\b/i, query: "Paddington", tokens: ["paddington"] },
  { regex: /\bknives out\b|\bglass onion\b/i, query: "Knives Out", tokens: ["knives out", "glass onion"] },
  { regex: /\bnow you see me\b/i, query: "Now You See Me", tokens: ["now you see me"] },
  { regex: /\bthe equalize?r\b/i, query: "The Equalizer", tokens: ["equalizer"] },
  { regex: /\btaken\b/i, query: "Taken", tokens: ["taken"] },
  { regex: /\bdead\s*pool\b/i, query: "Deadpool", tokens: ["deadpool"] },
];

const GENERIC_FRANCHISE_WORDS = new Set([
  "the", "a", "an", "love", "life", "dark", "star", "wars", "last", "lost",
  "dead", "home", "man", "men", "woman", "girl", "boy", "king", "queen",
  "time", "night", "day", "black", "white", "blue", "red", "american",
  "little", "big", "new", "old", "first", "one", "two", "my", "our", "bad",
  "good", "world", "city", "house", "room", "game", "road", "secret", "fire",
  "blood", "shadow", "ghost", "dream", "heart", "soul", "fallen", "rising",
]);

function normalizeFranchiseText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractFranchiseInfo(title, collectionName) {
  const combined = `${collectionName || ""} ${title || ""}`.trim();
  for (const rule of FRANCHISE_ROOT_PATTERNS) {
    if (rule.regex.test(combined)) {
      return { query: rule.query, tokens: rule.tokens };
    }
  }

  let candidate = String(collectionName || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(collection|trilogy|anthology|film series|movie series|series|saga|franchise)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!candidate && title) {
    const baseFromSubtitle = String(title).split(/\s*[:\-–—]\s*/)[0].trim();
    if (baseFromSubtitle.length >= 4 && baseFromSubtitle.length < String(title).length) {
      candidate = baseFromSubtitle;
    } else {
      const strippedSequel = String(title)
        .replace(/\s+(?:part\s+)?(?:ii|iii|iv|v|vi|vii|viii|ix|x|[2-9]|1\d)$/i, "")
        .trim();
      if (strippedSequel.length >= 4 && strippedSequel !== String(title).trim()) {
        candidate = strippedSequel;
      }
    }
  }

  if (!candidate) return null;
  const cleaned = candidate.replace(/^the\s+/i, "").trim();
  const normalized = normalizeFranchiseText(cleaned);
  if (normalized.length < 4 || GENERIC_FRANCHISE_WORDS.has(normalized)) {
    return null;
  }
  return { query: candidate, tokens: [normalized] };
}

function matchesFranchiseTokens(itemTitle, tokens) {
  if (!itemTitle || !Array.isArray(tokens) || tokens.length === 0) return false;
  const normalized = normalizeFranchiseText(itemTitle);
  const compact = normalized.replace(/\s+/g, "");
  return tokens.some((tok) => {
    const normTok = normalizeFranchiseText(tok);
    const compactTok = normTok.replace(/\s+/g, "");
    return (
      (normTok && normalized.includes(normTok)) ||
      (compactTok.length >= 5 && compact.includes(compactTok))
    );
  });
}

const recommendationsCache = new Map();
const RECOMMENDATIONS_CACHE_TTL = 15 * 60 * 1000;

// Fetch precise franchise-first + scored similar recommendations for "More Like This"
async function getMovieRecommendations(id, type = "movie") {
  const isTv = type === "tv";
  const cacheKey = `${isTv ? "tv" : "movie"}:${id}`;
  const cached = recommendationsCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < RECOMMENDATIONS_CACHE_TTL) {
    return cached.data;
  }

  const currentIdStr = String(id);
  const detailsPath = isTv ? `/tv/${id}` : `/movie/${id}`;

  try {
    const details = await tmdbRequest(detailsPath, {
      append_to_response: "recommendations,similar",
    });

    const sourceTitle = details?.title || details?.name || "";
    const collectionId = details?.belongs_to_collection?.id || null;
    const collectionName = details?.belongs_to_collection?.name || "";
    const sourceGenreIds = new Set(
      Array.isArray(details?.genres) ? details.genres.map((g) => Number(g.id)).filter(Boolean) : []
    );
    const sourceIsDoc = sourceGenreIds.has(99);
    const sourceLang = details?.original_language || "";

    const franchiseInfo = extractFranchiseInfo(sourceTitle, collectionName);

    const [collectionRes, franchiseSearchRes] = await Promise.all([
      collectionId
        ? tmdbRequest(`/collection/${collectionId}`).catch(() => null)
        : Promise.resolve(null),
      franchiseInfo
        ? tmdbRequest(isTv ? "/search/tv" : "/search/movie", {
            query: franchiseInfo.query,
            include_adult: false,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    const seen = new Set([currentIdStr]);
    const finalResults = [];

    const pushNormalized = (rawItem, meta) => {
      if (!rawItem || !rawItem.id) return false;
      const itemId = String(rawItem.id);
      if (seen.has(itemId)) return false;
      if (!rawItem.poster_path && !rawItem.backdrop_path) return false;
      seen.add(itemId);
      const norm = normalizeMovie(rawItem, { media_type: isTv ? "tv" : "movie" });
      finalResults.push({
        ...norm,
        isFranchise: Boolean(meta.isFranchise),
        matchReason: meta.matchReason || "Similar",
        matchTier: meta.tier || 3,
      });
      return true;
    };

    // Tier 1: Exact TMDB Collection (direct sequels / trilogy / saga)
    const todayIso = new Date().toISOString().slice(0, 10);
    const isReleased = (item) => {
      const d = item?.release_date || item?.first_air_date || "";
      if (!d) return false;
      return d <= todayIso;
    };

    const collectionParts = Array.isArray(collectionRes?.parts) ? collectionRes.parts : [];
    collectionParts
      .filter((p) => p && String(p.id) !== currentIdStr && (p.poster_path || p.backdrop_path))
      .sort((a, b) => {
        const relDiff = Number(isReleased(b)) - Number(isReleased(a));
        if (relDiff !== 0) return relDiff;
        const vDiff = (Number(b.vote_count) || 0) - (Number(a.vote_count) || 0);
        if (Math.abs(vDiff) > 500) return vDiff;
        return (Number(b.popularity) || 0) - (Number(a.popularity) || 0);
      })
      .forEach((p) => pushNormalized(p, { isFranchise: true, matchReason: "Same Franchise", tier: 1 }));

    // Tier 2: Cross-era franchise siblings (e.g. Raimi Spider-Man, Amazing Spider-Man, Spider-Verse)
    if (franchiseInfo && Array.isArray(franchiseSearchRes?.results)) {
      const minVotes = isTv ? 20 : 50;
      const siblings = franchiseSearchRes.results
        .filter((item) => {
          if (!item || !item.id || String(item.id) === currentIdStr) return false;
          if (!item.poster_path) return false;
          const itemTitle = item.title || item.name || "";
          if (!matchesFranchiseTokens(itemTitle, franchiseInfo.tokens)) return false;
          const itemGenres = Array.isArray(item.genre_ids) ? item.genre_ids.map(Number) : [];
          if (!sourceIsDoc && itemGenres.includes(99)) return false;
          const hasSharedGenre =
            sourceGenreIds.size === 0 ||
            itemGenres.length === 0 ||
            itemGenres.some((g) => sourceGenreIds.has(g));
          if (!hasSharedGenre) return false;
          const votes = Number(item.vote_count) || 0;
          const pop = Number(item.popularity) || 0;
          return (votes >= minVotes || pop >= 10) && isReleased(item);
        })
        .sort((a, b) => {
          const vDiff = (Number(b.vote_count) || 0) - (Number(a.vote_count) || 0);
          if (Math.abs(vDiff) > 500) return vDiff;
          return (Number(b.popularity) || 0) - (Number(a.popularity) || 0);
        });

      let addedSiblings = 0;
      for (const sib of siblings) {
        if (finalResults.length >= 12 && addedSiblings >= 4) break;
        if (pushNormalized(sib, { isFranchise: true, matchReason: "Same Franchise", tier: 2 })) {
          addedSiblings++;
        }
      }
    }

    // Tier 3: Rank-aware scored TMDB /recommendations + /similar
    const recResults = Array.isArray(details?.recommendations?.results)
      ? details.recommendations.results
      : [];
    const simResults = Array.isArray(details?.similar?.results)
      ? details.similar.results
      : [];

    const candidateMap = new Map();
    recResults.forEach((r, idx) => {
      if (!r || !r.id || String(r.id) === currentIdStr) return;
      candidateMap.set(String(r.id), { item: r, inRec: true, recIndex: idx, inSim: false, simIndex: 99 });
    });
    simResults.forEach((s, idx) => {
      if (!s || !s.id || String(s.id) === currentIdStr) return;
      const existing = candidateMap.get(String(s.id));
      if (existing) {
        existing.inSim = true;
        existing.simIndex = idx;
      } else {
        candidateMap.set(String(s.id), { item: s, inRec: false, recIndex: 99, inSim: true, simIndex: idx });
      }
    });

    // Promote any franchise-token match from /recommendations or /similar (e.g. Better Call Saul on Breaking Bad)
    if (franchiseInfo) {
      for (const entry of candidateMap.values()) {
        const title = entry.item.title || entry.item.name || "";
        if (matchesFranchiseTokens(title, franchiseInfo.tokens) && isReleased(entry.item)) {
          pushNormalized(entry.item, { isFranchise: true, matchReason: "Same Franchise", tier: 2 });
        }
      }
    }

    const scoredCandidates = Array.from(candidateMap.values())
      .map(({ item, inRec, recIndex, inSim, simIndex }) => {
        const itemGenres = Array.isArray(item.genre_ids) ? item.genre_ids.map(Number) : [];
        let score = 0;
        if (inRec) score += Math.max(22, 52 - recIndex * 1.5);
        if (inSim) score += Math.max(4, 14 - simIndex * 0.5);
        if (inRec && inSim) score += 10;
        const overlapCount = itemGenres.filter((g) => sourceGenreIds.has(g)).length;
        score += overlapCount * 5;
        if (sourceLang && item.original_language === sourceLang) score += 4;
        if (!sourceIsDoc && itemGenres.includes(99)) score -= 25;
        const votes = Number(item.vote_count) || 0;
        const avg = Number(item.vote_average) || 0;
        if (votes >= 500 && avg >= 7.5) score += 9;
        else if (votes >= 250 && avg >= 7.0) score += 5;
        if (votes >= 100 && avg < 6.0) score -= 12;
        if (votes < 25) score -= 20;
        if (!isReleased(item)) score -= 18;
        return { item, score, pop: Number(item.popularity) || 0 };
      })
      .sort((a, b) => b.score - a.score || b.pop - a.pop);

    for (const { item } of scoredCandidates) {
      if (finalResults.length >= 20) break;
      pushNormalized(item, { isFranchise: false, matchReason: "Similar", tier: 3 });
    }

    if (finalResults.length > 0) {
      recommendationsCache.set(cacheKey, { ts: Date.now(), data: finalResults });
      return finalResults;
    }
  } catch (err) {
    console.error("TMDB recommendations error:", err.message);
  }

  // Fallback: match by genres from catalogue
  try {
    const catalogue = await getNetflixCatalogue();
    const source = (catalogue.allMovies || []).find((m) => String(m.id) === currentIdStr);
    const targetGenres = source?.genres || ["Action", "Drama"];
    const related = (catalogue.allMovies || [])
      .filter((m) => String(m.id) !== currentIdStr)
      .filter((m) => (m.genres || []).some((g) => targetGenres.includes(g)))
      .sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0))
      .slice(0, 20);

    return related;
  } catch (_) {
    return [];
  }
}

// Complete Netflix-Style Catalogue (Movies + TV Shows)
async function getNetflixCatalogue() {
  const now = Date.now();
  if (cache.data && now - cache.timestamp < cache.ttl) {
    return cache.data;
  }

  try {
    const [
      trendingMovies,
      trendingTV,
      popularMovies,
      popularTV,
      topRatedMovies,
      topRatedTV,
      airingTV,
      nowPlaying,
      actionMovies,
      actionTV,
      sciFiMovies,
      sciFiTV,
      comedyMovies,
      comedyTV,
      horrorMovies,
      animationMovies,
      animationTV,
      dramaMovies,
      dramaTV,
    ] = await Promise.all([
      getTrendingMovies(),
      getTrendingTVShows(),
      getPopularMovies(),
      getPopularTVShows(),
      getTopRatedMovies(),
      getTopRatedTVShows(),
      getAiringTVShows(),
      getUpcomingMovies(),
      getMoviesByGenre(28, "Action"),
      getTVShowsByGenre(10759, "Action & Adventure"),
      getMoviesByGenre(878, "Sci-Fi"),
      getTVShowsByGenre(10765, "Sci-Fi & Fantasy"),
      getMoviesByGenre(35, "Comedy"),
      getTVShowsByGenre(35, "Comedy"),
      getMoviesByGenre(27, "Horror"),
      getMoviesByGenre(16, "Animation"),
      getTVShowsByGenre(16, "Animation"),
      getMoviesByGenre(18, "Drama"),
      getTVShowsByGenre(18, "Drama"),
    ]);

    // Mix movies and series by TMDB popularity so the homepage reflects what
    // is actually trending instead of ranking titles by rating.
    const trending = [...trendingMovies, ...trendingTV].sort(
      (a, b) => b.popularity - a.popularity
    );
    const popular = [...popularMovies, ...popularTV].sort((a, b) =>
      parseFloat(b.rating) - parseFloat(a.rating)
    );
    const topRated = [...topRatedMovies, ...topRatedTV].sort((a, b) =>
      parseFloat(b.rating) - parseFloat(a.rating)
    );
    const action = [...actionMovies, ...actionTV];
    const sciFi = [...sciFiMovies, ...sciFiTV];
    const comedy = [...comedyMovies, ...comedyTV];
    const horror = horrorMovies;
    const animation = [...animationMovies, ...animationTV];
    const drama = [...dramaMovies, ...dramaTV];

    // Top 10 with rank numbers (1 to 10)
    const top10 = trending.slice(0, 10).map((item, idx) => ({
      ...item,
      rank: idx + 1,
      isTop10: true,
    }));

    // Curate featured hero candidates: must have an authentic high-resolution backdrop and rich description
    const featuredCandidates = trending.filter(
      (m) =>
        m.backdrop &&
        !m.backdrop.includes("unsplash") &&
        m.description &&
        m.description.length >= 60 &&
        !m.description.toLowerCase().includes("cineverse")
    );
    const featuredMovies = (featuredCandidates.length >= 5 ? featuredCandidates : trending).slice(0, 6);
    featuredMovies.forEach((m) => {
      m.featured = true;
    });

    // Fetch official English trailer videos for featured candidates
    await Promise.all(
      featuredMovies.map(async (m) => {
        try {
          const endpoint = m.isTV ? `/tv/${m.id}/videos` : `/movie/${m.id}/videos`;
          const videoData = await tmdbRequest(endpoint, {
            language: "en-US",
            include_video_language: "en,null",
          });
          const trailerVideo = pickBestEnglishTrailer(videoData.results);
          if (trailerVideo?.key) {
            m.trailerKey = trailerVideo.key;
            m.trailerUrl = `https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=0`;
          }
        } catch (_) {}
      })
    );

    // Keep dedicated series rows alongside the mixed Netflix-style rows.
    const trendingSeries = trendingTV.slice(0, 20);
    const categories = [
      {
        id: "top-10",
        title: "Top 10 Trending Today",
        subtitle: "The movies and series getting the most attention this week",
        isTop10: true,
        movies: top10,
      },
      {
        id: "trending-movies",
        title: "Trending Movies",
        subtitle: "Movies people are talking about right now",
        movies: trendingMovies.slice(0, 20),
      },
      {
        id: "trending-series",
        title: "Trending Web Series",
        subtitle: "Series people are watching around the world",
        movies: trendingSeries,
      },
      {
        id: "popular-cineverse",
        title: "Popular on CineVerse",
        subtitle: "Popular movies and series picked for your next watch",
        movies: popular.slice(0, 20),
      },
      {
        id: "tv-shows",
        title: "Binge-Worthy Series",
        subtitle: "Popular shows made for your next binge",
        movies: popularTV.slice(0, 20),
      },
      {
        id: "action-thrillers",
        title: "Action & Adventure",
        subtitle: "High-stakes movies and series",
        movies: action.slice(0, 20),
      },
      {
        id: "scifi-beyond",
        title: "Sci-Fi & Fantasy",
        subtitle: "Movies and series from other worlds",
        movies: sciFi.slice(0, 20),
      },
      {
        id: "critically-acclaimed",
        title: "Critically Acclaimed",
        subtitle: "Highly rated movies and series",
        movies: topRated.slice(0, 20),
      },
      {
        id: "new-releases",
        title: "New & Now Airing",
        subtitle: "Recent films and series with new episodes airing",
        movies: [...nowPlaying, ...airingTV]
          .sort((a, b) => b.popularity - a.popularity)
          .slice(0, 20),
      },
      {
        id: "comedy-fun",
        title: "Comedy & Feel-Good",
        subtitle: "Movies and series for a lighter watch",
        movies: comedy.slice(0, 20),
      },
      {
        id: "dramas-stories",
        title: "Drama Series & Films",
        subtitle: "Moving stories and standout performances",
        movies: drama.slice(0, 20),
      },
    ];

    // Deduplicated master list of all movies
    const movieMap = new Map();
    const catalogueItems = [
      ...categories.flatMap((category) => category.movies),
      ...trending,
      ...popular,
      ...topRated,
      ...nowPlaying,
      ...airingTV,
      ...action,
      ...sciFi,
      ...comedy,
      ...horror,
      ...animation,
      ...drama,
    ];
    catalogueItems.forEach((movie) => {
      if (movie && !movieMap.has(movie.id)) {
        movieMap.set(movie.id, movie);
      }
    });

    const allMovies = Array.from(movieMap.values());

    const result = {
      categories,
      allMovies,
      featuredMovies,
    };

    cache.data = result;
    cache.timestamp = now;

    return result;
  } catch (error) {
    console.error("Failed to fetch live TMDB catalogue:", error.message);
    if (cache.data) return cache.data;
    throw error;
  }
}

// Paginated official trailer and clip feed. Video metadata is cached per title
// so scrolling does not repeat TMDB video lookups for the same catalogue.
async function getMovieReels(offset = 0, limit = 8) {
  const catalogue = await getNetflixCatalogue();
  const allMovies = catalogue.allMovies || [];
  const start = Math.max(0, Math.min(Number(offset) || 0, allMovies.length));
  const pageSize = Math.max(1, Math.min(Number(limit) || 8, 12));
  const page = allMovies.slice(start, start + pageSize);
  const videoTypePriority = new Map([
    ["Trailer", 0], ["Teaser", 1], ["Clip", 2], ["Featurette", 3],
    ["Behind the Scenes", 4], ["Bloopers", 5], ["Recap", 6],
  ]);

  const reelGroups = await Promise.all(page.map(async (movie) => {
    const isTV = Boolean(movie.isTV || movie.mediaType === "tv");
    const cacheKey = `${isTV ? "tv" : "movie"}:${movie.id}`;
    const cached = reelsVideoCache.get(cacheKey);
    let videos = cached && Date.now() - cached.timestamp < cache.ttl ? cached.videos : null;

    if (!videos) {
      let pending = reelsVideoInFlight.get(cacheKey);
      if (!pending) {
        const endpoint = isTV ? `/tv/${movie.id}/videos` : `/movie/${movie.id}/videos`;
        pending = tmdbRequest(endpoint, {
          include_video_language: "en,hi,ja,ko,es,fr,null",
        })
          .then((result) => {
            const allowedTypes = new Set(videoTypePriority.keys());
            const items = (result.results || [])
              .filter((video) => video.site === "YouTube" && video.key && allowedTypes.has(video.type))
              .sort((a, b) =>
                (Number(b.official) - Number(a.official)) ||
                (videoTypePriority.get(a.type) - videoTypePriority.get(b.type)) ||
                String(b.published_at || "").localeCompare(String(a.published_at || ""))
              );
            reelsVideoCache.set(cacheKey, { videos: items, timestamp: Date.now() });
            if (reelsVideoCache.size > 400) {
              const oldestKey = reelsVideoCache.keys().next().value;
              reelsVideoCache.delete(oldestKey);
            }
            return items;
          })
          .finally(() => reelsVideoInFlight.delete(cacheKey));
        reelsVideoInFlight.set(cacheKey, pending);
      }
      try {
        videos = await pending;
      } catch (_) {
        videos = [];
      }
    }

    // Keep the feed varied: at most one item of each video type per title.
    const pickedTypes = new Set();
    return videos
      .filter((video) => {
        if (pickedTypes.has(video.type)) return false;
        pickedTypes.add(video.type);
        return true;
      })
      .slice(0, 4)
      .map((video) => ({
        ...movie,
        id: movie.id,
        reelId: `${cacheKey}:${video.key}`,
        trailerKey: video.key,
        videoType: video.type,
        videoName: video.name,
        videoOfficial: Boolean(video.official),
      }));
  }));

  const nextOffset = start + page.length;
  return {
    reels: reelGroups.flat(),
    nextOffset,
    hasMore: nextOffset < allMovies.length,
    totalTitles: allMovies.length,
  };
}

const OTT_PROVIDER_CONFIG = {
  netflix: {
    slug: "netflix",
    name: "Netflix",
    providerId: 8,
    matchProviderIds: [8, 1796, 175],
    region: "IN",
    fallbackRegion: "US",
  },
  "prime-video": {
    slug: "prime-video",
    name: "Prime Video",
    providerId: 119,
    matchProviderIds: [119, 9, 2100, 613, 10],
    region: "IN",
    fallbackRegion: "US",
  },
  "disney-plus": {
    slug: "disney-plus",
    name: "Disney+",
    providerId: 337,
    matchProviderIds: [337, 2336, 508],
    region: "US",
    fallbackRegion: "IN",
  },
  jiohotstar: {
    slug: "jiohotstar",
    name: "JioHotstar",
    providerId: 2336,
    matchProviderIds: [2336, 337, 122],
    region: "IN",
    fallbackRegion: "US",
  },
  "apple-tv": {
    slug: "apple-tv",
    name: "Apple TV+",
    providerId: 350,
    matchProviderIds: [350, 2243],
    region: "IN",
    fallbackRegion: "US",
  },
  max: {
    slug: "max",
    name: "HBO Max",
    providerId: 1899,
    matchProviderIds: [1899, 1825, 384],
    region: "US",
    fallbackRegion: "US",
  },
  hulu: {
    slug: "hulu",
    name: "Hulu",
    providerId: 15,
    matchProviderIds: [15],
    region: "US",
    fallbackRegion: "US",
  },
  crunchyroll: {
    slug: "crunchyroll",
    name: "Crunchyroll",
    providerId: 283,
    matchProviderIds: [283, 1968],
    region: "IN",
    fallbackRegion: "US",
  },
};

const ottCatalogCache = new Map();

function buildSortParam(mediaType, sortKey) {
  if (sortKey === "newest") {
    return mediaType === "tv" ? "first_air_date.desc" : "primary_release_date.desc";
  }
  if (sortKey === "top_rated") {
    return "vote_average.desc";
  }
  return "popularity.desc";
}

function dedupeByTypeAndId(items = []) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const typeKey = item.mediaType === "tv" || item.isTV ? "tv" : "movie";
    const key = `${typeKey}:${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

async function getOttCatalog(slug) {
  const config = OTT_PROVIDER_CONFIG[String(slug || "").toLowerCase().trim()];
  if (!config) {
    throw new Error(`Unsupported OTT platform: ${slug}`);
  }

  const cached = ottCatalogCache.get(config.slug);
  if (cached && Date.now() - cached.timestamp < cache.ttl) {
    return cached.data;
  }

  const baseParams = {
    with_watch_providers: config.providerId,
    watch_region: config.region,
  };

  const [
    popMoviesData,
    topMoviesData,
    popTvData,
    topTvData,
    animeTvData,
    animeMoviesData,
  ] = await Promise.all([
    tmdbRequest("/discover/movie", { ...baseParams, sort_by: "popularity.desc", page: 1 }).catch(() => ({ results: [] })),
    tmdbRequest("/discover/movie", { ...baseParams, sort_by: "vote_average.desc", "vote_count.gte": 120, page: 1 }).catch(() => ({ results: [] })),
    tmdbRequest("/discover/tv", { ...baseParams, sort_by: "popularity.desc", page: 1 }).catch(() => ({ results: [] })),
    tmdbRequest("/discover/tv", { ...baseParams, sort_by: "vote_average.desc", "vote_count.gte": 80, page: 1 }).catch(() => ({ results: [] })),
    tmdbRequest("/discover/tv", { ...baseParams, with_genres: 16, sort_by: "popularity.desc", page: 1 }).catch(() => ({ results: [] })),
    tmdbRequest("/discover/movie", { ...baseParams, with_genres: 16, sort_by: "popularity.desc", page: 1 }).catch(() => ({ results: [] })),
  ]);

  const popularMovies = (popMoviesData.results || [])
    .filter((m) => m && m.poster_path)
    .map((m) => normalizeMovie(m, { media_type: "movie" }));
  const topRatedMovies = (topMoviesData.results || [])
    .filter((m) => m && m.poster_path)
    .map((m) => normalizeMovie(m, { media_type: "movie" }));
  const popularSeries = (popTvData.results || [])
    .filter((t) => t && t.poster_path)
    .map((t) => normalizeMovie(t, { media_type: "tv" }));
  const topRatedSeries = (topTvData.results || [])
    .filter((t) => t && t.poster_path)
    .map((t) => normalizeMovie(t, { media_type: "tv" }));
  const animeSeries = (animeTvData.results || [])
    .filter((t) => t && t.poster_path)
    .map((t) => normalizeMovie(t, { media_type: "tv", defaultGenre: "Animation" }));
  const animeMovies = (animeMoviesData.results || [])
    .filter((m) => m && m.poster_path)
    .map((m) => normalizeMovie(m, { media_type: "movie", defaultGenre: "Animation" }));

  const anime = dedupeByTypeAndId([...animeSeries, ...animeMovies]).sort(
    (a, b) => b.popularity - a.popularity
  );
  const trending = dedupeByTypeAndId([...popularMovies, ...popularSeries]).sort(
    (a, b) => b.popularity - a.popularity
  );
  const criticallyAcclaimed = dedupeByTypeAndId([...topRatedMovies, ...topRatedSeries]).sort(
    (a, b) => parseFloat(b.rating) - parseFloat(a.rating)
  );
  const top10 = trending.slice(0, 10).map((item, idx) => ({
    ...item,
    rank: idx + 1,
    isTop10: true,
  }));

  const featuredPool = trending.filter(
    (m) =>
      m.backdrop &&
      !m.backdrop.includes("unsplash") &&
      m.description &&
      m.description.length >= 40
  );
  const featured = (featuredPool.length >= 4 ? featuredPool : trending).slice(0, 6).map((m) => ({
    ...m,
    featured: true,
  }));

  await Promise.all(
    featured.map(async (m) => {
      try {
        const endpoint = m.isTV ? `/tv/${m.id}/videos` : `/movie/${m.id}/videos`;
        const videoData = await tmdbRequest(endpoint, {
          language: "en-US",
          include_video_language: "en,null",
        });
        const trailerVideo = pickBestEnglishTrailer(videoData.results);
        if (trailerVideo?.key) {
          m.trailerKey = trailerVideo.key;
          m.trailerUrl = `https://www.youtube.com/embed/${trailerVideo.key}?autoplay=1&mute=0`;
        }
      } catch (_) {}
    })
  );

  const categories = [
    top10.length > 0 && {
      id: `ott-${config.slug}-top10`,
      title: `Top 10 on ${config.name}`,
      subtitle: `Most watched movies and series streaming on ${config.name}`,
      isTop10: true,
      movies: top10,
    },
    popularMovies.length > 0 && {
      id: `ott-${config.slug}-movies`,
      title: `Movies on ${config.name}`,
      subtitle: `Featured films available to stream on ${config.name}`,
      movies: popularMovies,
    },
    popularSeries.length > 0 && {
      id: `ott-${config.slug}-series`,
      title: `Web Series on ${config.name}`,
      subtitle: `Binge-worthy shows streaming on ${config.name}`,
      movies: popularSeries,
    },
    anime.length > 0 && {
      id: `ott-${config.slug}-anime`,
      title: `Anime & Animation on ${config.name}`,
      subtitle: `Animated series and films included on ${config.name}`,
      movies: anime,
    },
    criticallyAcclaimed.length > 0 && {
      id: `ott-${config.slug}-top-rated`,
      title: `Critically Acclaimed on ${config.name}`,
      subtitle: `Highest rated titles streaming on ${config.name}`,
      movies: criticallyAcclaimed,
    },
  ].filter(Boolean);

  const allTitles = dedupeByTypeAndId([
    ...trending,
    ...criticallyAcclaimed,
    ...anime,
  ]);

  const payload = {
    provider: config,
    featured,
    categories,
    movies: popularMovies,
    series: popularSeries,
    anime,
    allTitles,
  };

  ottCatalogCache.set(config.slug, { data: payload, timestamp: Date.now() });
  return payload;
}

async function discoverOttCatalog(slug, options = {}) {
  const config = OTT_PROVIDER_CONFIG[String(slug || "").toLowerCase().trim()];
  if (!config) {
    throw new Error(`Unsupported OTT platform: ${slug}`);
  }

  const category = String(options.category || "all").toLowerCase();
  const genreName = String(options.genre || "All").trim();
  const sort = String(options.sort || "popular").toLowerCase();
  const page = Math.max(1, Math.min(Number(options.page) || 1, 5));

  const genreKey = genreName.toLowerCase();
  const genreInfo = genreKey !== "all" ? GENRE_MAP[genreKey] : null;
  const movieVoteFloor = sort === "top_rated" ? 80 : 180;

  const buildMovieParams = (minVotes = movieVoteFloor) => {
    const genreIds = [];
    if (category === "anime") genreIds.push(16);
    if (genreInfo?.movieId && !genreIds.includes(genreInfo.movieId)) {
      genreIds.push(genreInfo.movieId);
    }
    return {
      with_watch_providers: config.providerId,
      watch_region: config.region,
      sort_by: buildSortParam("movie", sort),
      page,
      "vote_count.gte": minVotes,
      ...(genreIds.length ? { with_genres: genreIds.join(",") } : {}),
    };
  };

  const buildTvParams = () => {
    const genreIds = [];
    if (category === "anime") genreIds.push(16);
    if (genreInfo?.tvId && !genreIds.includes(genreInfo.tvId)) {
      genreIds.push(genreInfo.tvId);
    } else if (genreInfo && !genreInfo.tvId) {
      // TV fallback for movie-only genres (Horror/Thriller) -> Mystery/Suspense 9648
      genreIds.push(9648);
    }
    return {
      with_watch_providers: config.providerId,
      watch_region: config.region,
      sort_by: buildSortParam("tv", sort),
      page,
      "vote_count.gte": sort === "top_rated" ? 40 : 20,
      ...(genreIds.length ? { with_genres: genreIds.join(",") } : {}),
    };
  };

  const includeMovies = category === "all" || category === "movies" || category === "anime";
  // Skip non-exact TV fallback on "all" when a movie-only genre (Horror/Thriller) has an exact movie match
  const hasExactTvGenre = !genreInfo || Boolean(genreInfo.tvId);
  const includeTv =
    category === "series" ||
    (hasExactTvGenre && (category === "all" || category === "anime"));

  let [movieData, tvData] = await Promise.all([
    includeMovies
      ? tmdbRequest("/discover/movie", buildMovieParams(movieVoteFloor)).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
    includeTv
      ? tmdbRequest("/discover/tv", buildTvParams()).catch(() => ({ results: [] }))
      : Promise.resolve({ results: [] }),
  ]);

  if (includeMovies && (movieData.results || []).length < 8) {
    const wider = await tmdbRequest("/discover/movie", buildMovieParams(15)).catch(() => ({ results: [] }));
    if ((wider.results || []).length > (movieData.results || []).length) {
      movieData = wider;
    }
  }

  const movieItems = (movieData.results || [])
    .filter((m) => m && m.poster_path)
    .map((m) => normalizeMovie(m, { media_type: "movie" }));
  const tvItems = (tvData.results || [])
    .filter((t) => t && t.poster_path)
    .map((t) => normalizeMovie(t, { media_type: "tv" }));

  const merged = dedupeByTypeAndId([...movieItems, ...tvItems]);
  if (sort === "newest") {
    merged.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  } else if (sort === "top_rated") {
    merged.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
  } else {
    merged.sort((a, b) => qualityPopularScore(b) - qualityPopularScore(a));
  }
  return merged;
}

function itemHasProvider(watchData, config) {
  const results = watchData?.results || {};
  const idSet = new Set(config.matchProviderIds || [config.providerId]);
  const regionsToCheck = [config.region, config.fallbackRegion, "US", "IN"].filter(Boolean);
  for (const reg of regionsToCheck) {
    const entry = results[reg];
    if (!entry) continue;
    const pools = [
      ...(entry.flatrate || []),
      ...(entry.free || []),
      ...(entry.ads || []),
    ];
    if (pools.some((p) => idSet.has(Number(p.provider_id)))) {
      return true;
    }
  }
  return false;
}

async function searchOttCatalog(slug, query, category = "all") {
  const config = OTT_PROVIDER_CONFIG[String(slug || "").toLowerCase().trim()];
  if (!config) {
    throw new Error(`Unsupported OTT platform: ${slug}`);
  }
  const cleanQuery = String(query || "").trim();
  const cat = String(category || "all").toLowerCase();

  if (!cleanQuery) {
    return discoverOttCatalog(config.slug, { category: cat });
  }

  const [multiData, catalog] = await Promise.all([
    tmdbRequest("/search/multi", { query: cleanQuery, include_adult: false }).catch(() => ({ results: [] })),
    getOttCatalog(config.slug).catch(() => null),
  ]);

  const rawCandidates = (multiData.results || [])
    .filter((item) => {
      if (!item || !item.id || !item.poster_path) return false;
      if (item.media_type !== "movie" && item.media_type !== "tv") return false;
      if (cat === "movies" && item.media_type !== "movie") return false;
      if (cat === "series" && item.media_type !== "tv") return false;
      if (cat === "anime" && !(item.genre_ids || []).includes(16)) return false;
      return true;
    })
    .slice(0, 14);

  const verified = await Promise.all(
    rawCandidates.map(async (item) => {
      try {
        const providerEndpoint = item.media_type === "tv"
          ? `/tv/${item.id}/watch/providers`
          : `/movie/${item.id}/watch/providers`;
        const wp = await tmdbRequest(providerEndpoint);
        if (!itemHasProvider(wp, config)) return null;
        return normalizeMovie(item, { media_type: item.media_type });
      } catch (_) {
        return null;
      }
    })
  );

  const qLower = cleanQuery.toLowerCase();
  const localCatalogMatches = (catalog?.allTitles || []).filter((item) => {
    const titleMatch = (item.title || "").toLowerCase().includes(qLower);
    if (!titleMatch) return false;
    if (cat === "movies" && (item.mediaType === "tv" || item.isTV)) return false;
    if (cat === "series" && item.mediaType !== "tv" && !item.isTV) return false;
    if (cat === "anime" && !(item.genres || []).some((g) => g.toLowerCase() === "animation")) return false;
    return true;
  });

  return dedupeByTypeAndId([...verified.filter(Boolean), ...localCatalogMatches]);
}

module.exports = {
  searchMovies,
  searchMultimedia,
  getMovieDetails,
  getMovieRecommendations,
  getTVShowDetails,
  getTVSeasonEpisodes,
  getTrendingMovies,
  getTrendingTVShows,
  getPopularMovies,
  getPopularTVShows,
  getTopRatedMovies,
  getTopRatedTVShows,
  getAiringTVShows,
  getUpcomingMovies,
  getMoviesByGenre,
  getTVShowsByGenre,
  discoverByGenre,
  getNetflixCatalogue,
  getMovieReels,
  getOttCatalog,
  discoverOttCatalog,
  searchOttCatalog,
};
