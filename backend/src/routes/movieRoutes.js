const express = require("express");
const router = express.Router();

const {
  getNetflixCatalogue,
  searchMovies,
  searchMultimedia,
  getMovieDetails,
  getMovieRecommendations,
  getTVShowDetails,
  getTVSeasonEpisodes,
  discoverByGenre,
  getMovieReels,
  getOttCatalog,
  discoverOttCatalog,
  searchOttCatalog,
} = require("../../services/tmdbService");
const { requestMovieReels } = require("../../services/kinoCheckService");
const { getTitleFacts } = require("../../services/omdbService");

// GET /api/movies/netflix
// Return curated Netflix categories (Top 10, Trending, Action, Sci-Fi, etc.)
router.get("/netflix", async (req, res) => {
  try {
    const catalogue = await getNetflixCatalogue();

    res.json({
      success: true,
      categories: catalogue.categories,
      featuredMovies: catalogue.featuredMovies,
      count: catalogue.allMovies.length,
    });
  } catch (error) {
    console.error("Netflix catalogue error:", error.message);
    res.status(500).json({
      success: false,
      message: "Unable to load Netflix catalogue.",
    });
  }
});

// GET /api/movies
// Return complete catalogue of all available movies (~100+ titles)
router.get("/", async (req, res) => {
  try {
    const catalogue = await getNetflixCatalogue();

    res.json({
      success: true,
      count: catalogue.allMovies.length,
      data: catalogue.allMovies,
      categories: catalogue.categories,
      featuredMovies: catalogue.featuredMovies,
    });
  } catch (error) {
    console.error("Movie catalogue error:", error.message);
    res.status(500).json({
      success: false,
      message: "Unable to load movies.",
    });
  }
});

// GET /api/movies/reels?offset=0&limit=8
// Return official YouTube trailers, teasers, and short clips page by page.
router.get("/reels", async (req, res) => {
  const offset = Number.parseInt(req.query.offset, 10) || 0;
  const limit = Number.parseInt(req.query.limit, 10) || 8;
  if (offset < 0 || limit < 1 || limit > 12) {
    return res.status(400).json({ success: false, message: "Invalid reels page." });
  }

  try {
    const result = await getMovieReels(offset, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("Movie reels error:", error.message);
    res.status(502).json({ success: false, message: "Unable to load more reels." });
  }
});

// GET /api/movies/movie-reels?feed=trending&page=1&category=all
// Proxy KinoCheck video metadata so optional API credentials stay server-side.
router.get("/movie-reels", async (req, res) => {
  const { feed, page, limit, category, language, seed } = req.query;
  if (feed && !["trending", "latest"].includes(String(feed))) {
    return res.status(400).json({ success: false, message: "Feed must be trending or latest." });
  }
  if (category && !["all", "trailers", "moments"].includes(String(category))) {
    return res.status(400).json({ success: false, message: "Unsupported video category." });
  }

  try {
    const result = await requestMovieReels({ feed, page, limit, category, language, seed });
    res.json({ success: true, ...result });
  } catch (error) {
    console.error("KinoCheck movie reels error:", error.message);
    res.status(502).json({ success: false, message: "Unable to load Movie Reels right now." });
  }
});

// GET /api/movies/search?q=query
// Search both movies and TV shows
router.get("/search", async (req, res) => {
  const query = String(req.query.q || "").trim();

  if (!query) {
    return res.status(400).json({
      success: false,
      message: "Please provide a search query using ?q=movie-name",
    });
  }

  try {
    const results = await searchMultimedia(query);

    res.json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    console.error("Search error:", error.message);
    res.status(502).json({
      success: false,
      message: "Search query failed.",
    });
  }
});

// GET /api/movies/genre/:genre
// Discover movies and series by genre from TMDB + catalogue
router.get("/genre/:genre", async (req, res) => {
  try {
    const requestedGenre = req.params.genre;
    const results = await discoverByGenre(requestedGenre);

    res.json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    console.error("Genre filter error:", error.message);
    res.status(500).json({
      success: false,
      message: "Unable to filter movies by genre.",
    });
  }
});

// GET /api/movies/ott/:slug/discover?category=all&genre=All&sort=popular&page=1
router.get("/ott/:slug/discover", async (req, res) => {
  try {
    const results = await discoverOttCatalog(req.params.slug, req.query);
    res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    console.error("OTT discover error:", error.message);
    res.status(404).json({ success: false, message: error.message || "OTT platform not found.", data: [] });
  }
});

// GET /api/movies/ott/:slug/search?q=query&category=all
router.get("/ott/:slug/search", async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();
    const category = String(req.query.category || "all").trim();
    const results = await searchOttCatalog(req.params.slug, query, category);
    res.json({ success: true, count: results.length, data: results });
  } catch (error) {
    console.error("OTT search error:", error.message);
    res.status(404).json({ success: false, message: error.message || "OTT search failed.", data: [] });
  }
});

// GET /api/movies/ott/:slug
router.get("/ott/:slug", async (req, res) => {
  try {
    const payload = await getOttCatalog(req.params.slug);
    res.json({ success: true, ...payload });
  } catch (error) {
    console.error("OTT catalogue error:", error.message);
    res.status(404).json({ success: false, message: error.message || "OTT platform not found." });
  }
});

// GET /api/movies/facts/:imdbId
// IMDb / Rotten Tomatoes / Metacritic scores, awards and box office via OMDb
router.get("/facts/:imdbId", async (req, res) => {
  const imdbId = String(req.params.imdbId || "");
  if (!/^tt\d{5,10}$/.test(imdbId)) {
    return res.status(400).json({ success: false, message: "Invalid IMDb ID." });
  }
  try {
    const data = await getTitleFacts(imdbId);
    res.set("Cache-Control", "public, max-age=3600");
    res.json({ success: true, data });
  } catch (error) {
    console.error("OMDb facts error:", error.message);
    res.status(502).json({ success: false, message: "Unable to load ratings and awards." });
  }
});

// GET /api/movies/:id/seasons/:seasonNumber (also supports /tv/:id/seasons/:seasonNumber)
router.get(["/:id/seasons/:seasonNumber", "/tv/:id/seasons/:seasonNumber"], async (req, res) => {
  const showId = String(req.params.id);
  const seasonNumber = Number(req.params.seasonNumber);
  if (!/^\d+$/.test(showId) || !Number.isInteger(seasonNumber) || seasonNumber < 0) {
    return res.status(400).json({ success: false, message: "Invalid show or season ID." });
  }

  try {
    const episodes = await getTVSeasonEpisodes(showId, seasonNumber);
    res.json({ success: true, data: episodes });
  } catch (error) {
    console.error("TV season error:", error.message);
    res.status(502).json({ success: false, message: "Unable to load this season." });
  }
});

// GET /api/movies/tv/:id
// Explicit TV show details endpoint
router.get("/tv/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const details = await getTVShowDetails(id);
    res.json({ success: true, data: details });
  } catch (error) {
    console.error("TV Details error:", error.message);
    res.status(404).json({ success: false, message: "TV Show not found." });
  }
});

// GET /api/movies/:id/recommendations
// Return personalized/similar titles for "Because You Watched"
router.get(["/:id/recommendations", "/tv/:id/recommendations"], async (req, res) => {
  const { id } = req.params;
  const type = req.query.type; // 'movie' or 'tv'
  try {
    const recommendations = await getMovieRecommendations(id, type);
    res.json({
      success: true,
      data: recommendations,
    });
  } catch (error) {
    console.error("Recommendations error:", error.message);
    res.status(500).json({
      success: false,
      message: "Unable to load recommendations.",
      data: [],
    });
  }
});

// GET /api/movies/:id
// Get details for a movie or TV show
router.get("/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const type = req.query.type; // 'movie' or 'tv'

    let details;
    if (type === 'tv') {
      details = await getTVShowDetails(id);
    } else if (type === 'movie') {
      details = await getMovieDetails(id);
    } else {
      // Check if known in Netflix catalogue as TV
      let knownAsTv = false;
      try {
        const catalogue = await getNetflixCatalogue();
        const found = catalogue.allMovies.find((m) => String(m.id) === String(id));
        if (found && (found.isTV || found.mediaType === "tv")) {
          knownAsTv = true;
        }
      } catch (_) {}

      if (knownAsTv) {
        try {
          details = await getTVShowDetails(id);
        } catch (_) {
          details = await getMovieDetails(id);
        }
      } else {
        // Try movie first, fallback to TV if not found
        try {
          details = await getMovieDetails(id);
        } catch (error) {
          details = await getTVShowDetails(id);
        }
      }
    }

    res.json({
      success: true,
      data: details,
    });
  } catch (error) {
    console.error("Details error:", error.message);
    res.status(404).json({
      success: false,
      message: "Content not found.",
    });
  }
});

module.exports = router;
