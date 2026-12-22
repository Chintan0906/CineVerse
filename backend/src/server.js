const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
require("dotenv").config();
require("./dnsConfig");
const connectDB = require("./db");

const movieRoutes = require("./routes/movieRoutes");
const tmdbRoutes = require("./routes/tmdbRoutes");
const subtitleRoutes = require("./routes/subtitleRoutes");
const authRoutes = require("./routes/authRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");
const activityRoutes = require("./routes/activityRoutes");
const streamRoutes = require("./routes/streamRoutes");
const libraryRoutes = require("./routes/libraryRoutes");
const partyRoutes = require("./routes/partyRoutes");
const shareRoutes = require("./routes/shareRoutes");
const { getTrendingMovies } = require("../services/tmdbService");

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
connectDB();

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin or any origin for public catalog API
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(cookieParser());
// Synced libraries can exceed the default 100kb body limit, so parse them first with a larger cap
app.use("/api/library", express.json({ limit: "2mb" }), libraryRoutes);
app.use(express.json());

// Open Graph preview pages for shared watchlists (served at /s/* so links stay short)
app.use("/s", shareRoutes);

// API Routes
app.use("/api/movies", movieRoutes);
app.use("/api/tmdb", tmdbRoutes);
app.use("/api/subtitles", subtitleRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/stream", streamRoutes);
app.use("/api/parties", partyRoutes);

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to CineVerse API!",
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "CineVerse backend is running!",
    timestamp: new Date().toISOString(),
  });
});

// TMDB test endpoint
app.get("/api/tmdb-test", async (req, res) => {
  try {
    const movies = await getTrendingMovies();

    res.json({
      success: true,
      count: movies.length,
      movies: movies.slice(0, 5),
    });
  } catch (error) {
    console.error("TMDB test failed:", error.message);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Start server if run directly (not imported as a module or in serverless)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CineVerse API running at http://localhost:${PORT}`);
  });
}

module.exports = app;
