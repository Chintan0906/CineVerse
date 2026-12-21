const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const UserActivity = require("../models/UserActivity");
const tmdbService = require("./tmdbService");

const databasePath =
  process.env.DATABASE_PATH ||
  (process.env.VERCEL
    ? path.join("/tmp", "cineverse.sqlite")
    : path.join(__dirname, "..", "data", "cineverse.sqlite"));
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new DatabaseSync(databasePath);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS user_activities (
    user_id TEXT NOT NULL,
    tmdb_id TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'movie',
    title TEXT NOT NULL DEFAULT '',
    genres TEXT NOT NULL DEFAULT '[]',
    original_language TEXT NOT NULL DEFAULT 'en',
    completion_percent REAL NOT NULL DEFAULT 0,
    rating REAL NOT NULL DEFAULT 0,
    skipped INTEGER NOT NULL DEFAULT 0,
    timestamp INTEGER NOT NULL,
    PRIMARY KEY (user_id, tmdb_id)
  );
  CREATE INDEX IF NOT EXISTS ua_user_idx ON user_activities(user_id);
  CREATE INDEX IF NOT EXISTS ua_tmdb_idx ON user_activities(tmdb_id);
`);

async function recordActivity(userId, media = {}) {
  const cleanUser = String(userId || "").trim();
  const tmdbId = String(media.tmdbId || media.id || "").trim();
  if (!cleanUser || !tmdbId) return;

  const mediaType = media.mediaType === "tv" || media.isTV ? "tv" : "movie";
  const title = String(media.title || media.name || "").trim();
  const genres = Array.isArray(media.genres) ? media.genres : [];
  const originalLanguage = String(media.originalLanguage || media.original_language || "en")
    .trim()
    .toLowerCase();
  const completion = Math.max(0, Math.min(100, Number(media.completionPercent ?? media.progressPercent ?? 0) || 0));
  const rating = Number(media.userRating ?? media.ratingScore ?? 0) || 0;
  const skipped = media.skipped ? 1 : 0;
  const now = Date.now();

  try {
    const existing = db
      .prepare("SELECT * FROM user_activities WHERE user_id = ? AND tmdb_id = ?")
      .get(cleanUser, tmdbId);

    const mergedCompletion = existing
      ? Math.max(Number(existing.completion_percent) || 0, completion)
      : completion;
    const mergedRating = rating > 0 ? rating : Number(existing?.rating) || 0;
    const mergedSkipped =
      media.skipped !== undefined ? skipped : existing ? Number(existing.skipped) || 0 : 0;

    db.prepare(`
      INSERT INTO user_activities (
        user_id, tmdb_id, media_type, title, genres, original_language,
        completion_percent, rating, skipped, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, tmdb_id) DO UPDATE SET
        media_type = excluded.media_type,
        title = CASE WHEN excluded.title != '' THEN excluded.title ELSE user_activities.title END,
        genres = CASE WHEN excluded.genres != '[]' THEN excluded.genres ELSE user_activities.genres END,
        original_language = excluded.original_language,
        completion_percent = MAX(user_activities.completion_percent, excluded.completion_percent),
        rating = CASE WHEN excluded.rating > 0 THEN excluded.rating ELSE user_activities.rating END,
        skipped = ?,
        timestamp = excluded.timestamp
    `).run(
      cleanUser,
      tmdbId,
      mediaType,
      title,
      JSON.stringify(genres),
      originalLanguage || "en",
      mergedCompletion,
      mergedRating,
      mergedSkipped,
      now,
      mergedSkipped
    );
  } catch (err) {
    console.error("SQLite recordActivity warning:", err.message);
  }

  // Secondary Mongoose log if MongoDB is connected
  try {
    if (UserActivity.db?.readyState === 1) {
      await UserActivity.create({
        userId: cleanUser,
        tmdbId,
        title,
        mediaType,
        genres,
      });
    }
  } catch (_) {}
}

function getPositiveIdsForUser(rows) {
  const positives = new Set();
  for (const r of rows) {
    if (Number(r.skipped) === 1) continue;
    const rating = Number(r.rating) || 0;
    if (rating > 0 && rating <= 2) continue;
    positives.add(String(r.tmdb_id));
  }
  return positives;
}

async function getSimilarUsersRecommendations({
  userId = "",
  watchedIds = [],
  skippedIds = [],
  limit = 16,
} = {}) {
  try {
    const allRows = db
      .prepare("SELECT * FROM user_activities ORDER BY timestamp DESC LIMIT 2000")
      .all();

    if (!allRows || allRows.length === 0) {
      return { hasEnoughData: false, matchedUsers: 0, items: [] };
    }

    const byUser = new Map();
    for (const row of allRows) {
      const uid = String(row.user_id || "");
      if (!uid) continue;
      if (!byUser.has(uid)) byUser.set(uid, []);
      byUser.get(uid).push(row);
    }

    const targetPositives = new Set(
      (Array.isArray(watchedIds) ? watchedIds : []).map((id) => String(id).trim()).filter(Boolean)
    );
    const targetExcluded = new Set([
      ...targetPositives,
      ...(Array.isArray(skippedIds) ? skippedIds : []).map((id) => String(id).trim()).filter(Boolean),
    ]);

    if (userId && byUser.has(String(userId))) {
      for (const r of byUser.get(String(userId))) {
        const tid = String(r.tmdb_id);
        if (Number(r.skipped) === 1 || (Number(r.rating) > 0 && Number(r.rating) <= 2)) {
          targetExcluded.add(tid);
        } else {
          targetPositives.add(tid);
        }
      }
    }

    if (targetPositives.size === 0 || byUser.size < 2) {
      return { hasEnoughData: false, matchedUsers: 0, items: [] };
    }

    const similarPeers = [];
    for (const [peerId, peerRows] of byUser.entries()) {
      if (userId && peerId === String(userId)) continue;
      const peerPositives = getPositiveIdsForUser(peerRows);
      if (peerPositives.size === 0) continue;

      let intersection = 0;
      for (const tid of targetPositives) {
        if (peerPositives.has(tid)) intersection += 1;
      }
      if (intersection === 0) continue;

      const union = new Set([...targetPositives, ...peerPositives]).size;
      const similarity = union > 0 ? intersection / union : 0;
      if (similarity > 0) {
        similarPeers.push({ peerId, peerRows, similarity, overlap: intersection });
      }
    }

    // Require at least 2 similar users or a strong multi-overlap peer to activate collaborative row
    if (similarPeers.length === 0) {
      return { hasEnoughData: false, matchedUsers: 0, items: [] };
    }

    similarPeers.sort((a, b) => b.similarity - a.similarity || b.overlap - a.overlap);
    const candidateScores = new Map();

    for (const peer of similarPeers.slice(0, 25)) {
      for (const row of peer.peerRows) {
        const tid = String(row.tmdb_id);
        if (targetExcluded.has(tid)) continue;
        if (Number(row.skipped) === 1) continue;
        const rScore = Number(row.rating) || 0;
        if (rScore > 0 && rScore <= 2) continue;

        const completionFactor = 1 + ((Number(row.completion_percent) || 50) / 100) * 0.8;
        const ratingFactor = rScore >= 4 ? 1.4 : 1.0;
        const increment = peer.similarity * completionFactor * ratingFactor;

        const prev = candidateScores.get(tid) || {
          tmdbId: tid,
          mediaType: row.media_type || "movie",
          score: 0,
          peerCount: 0,
        };
        prev.score += increment;
        prev.peerCount += 1;
        candidateScores.set(tid, prev);
      }
    }

    const ranked = Array.from(candidateScores.values())
      .sort((a, b) => b.score - a.score || b.peerCount - a.peerCount)
      .slice(0, Math.min(8, Number(limit) || 8));

    if (ranked.length === 0) {
      return { hasEnoughData: false, matchedUsers: similarPeers.length, items: [] };
    }

    const hydrated = await Promise.all(
      ranked.map(async (entry) => {
        try {
          const item =
            entry.mediaType === "tv"
              ? await tmdbService.getTVShowDetails(entry.tmdbId)
              : await tmdbService.getMovieDetails(entry.tmdbId);
          if (!item || !item.poster) return null;
          return {
            ...item,
            collabScore: Number(entry.score.toFixed(3)),
            collabPeerCount: entry.peerCount,
          };
        } catch (_) {
          return null;
        }
      })
    );

    const validItems = hydrated.filter(Boolean);
    return {
      hasEnoughData: validItems.length > 0,
      matchedUsers: similarPeers.length,
      items: validItems,
    };
  } catch (err) {
    console.error("getSimilarUsersRecommendations warning:", err.message);
    return { hasEnoughData: false, matchedUsers: 0, items: [] };
  }
}

async function getCuratedRecommendations(userId) {
  try {
    const recentActivity = db
      .prepare(
        "SELECT * FROM user_activities WHERE user_id = ? AND skipped = 0 ORDER BY timestamp DESC LIMIT 12"
      )
      .all(String(userId || ""));

    if (!recentActivity || recentActivity.length === 0) {
      const catalogue = await tmdbService.getNetflixCatalogue();
      return catalogue.featuredMovies.slice(0, 12);
    }

    const genreWeights = {};
    for (const act of recentActivity) {
      let parsedGenres = [];
      try {
        parsedGenres = JSON.parse(act.genres || "[]");
      } catch (_) {}
      const completionWeight =
        1 + ((Number(act.completion_percent) || 40) / 100) + ((Number(act.rating) || 0) >= 4 ? 0.6 : 0);
      for (const genre of parsedGenres) {
        genreWeights[genre] = (genreWeights[genre] || 0) + completionWeight;
      }
    }

    let topGenre = "Action";
    let maxWeight = 0;
    for (const [genre, w] of Object.entries(genreWeights)) {
      if (w > maxWeight) {
        maxWeight = w;
        topGenre = genre;
      }
    }

    const mostRecent = recentActivity[0];
    const [collab, recommendations, specificRecs] = await Promise.all([
      getSimilarUsersRecommendations({ userId }),
      tmdbService.discoverByGenre(topGenre).catch(() => []),
      tmdbService
        .getMovieRecommendations(mostRecent.tmdb_id, mostRecent.media_type)
        .catch(() => []),
    ]);

    const seen = new Set(recentActivity.map((a) => String(a.tmdb_id)));
    const result = [];
    for (const item of [...(collab.items || []), ...specificRecs, ...recommendations]) {
      if (!item?.id || seen.has(String(item.id))) continue;
      seen.add(String(item.id));
      result.push(item);
      if (result.length >= 20) break;
    }

    return result;
  } catch (error) {
    console.error("Error getting recommendations:", error.message);
    return [];
  }
}

module.exports = {
  recordActivity,
  getSimilarUsersRecommendations,
  getCuratedRecommendations,
};
