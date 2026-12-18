const express = require("express");
const router = express.Router();
const {
  getCuratedRecommendations,
  getSimilarUsersRecommendations,
} = require("../../services/recommendationService");
const { getUserForSession } = require("../../services/authService");

function resolveActorId(req) {
  const token = req.cookies?.cineverse_session;
  const user = token ? getUserForSession(token) : null;
  if (user?.id) return String(user.id);
  const anonId = String(req.body?.profileId || req.query?.profileId || "").trim();
  if (anonId && /^[a-zA-Z0-9_-]{4,64}$/.test(anonId)) {
    return `anon:${anonId}`;
  }
  return "";
}

// GET /api/recommendations/curated
router.get("/curated", async (req, res) => {
  try {
    const actorId = resolveActorId(req);
    if (!actorId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const recommendations = await getCuratedRecommendations(actorId);
    return res.json({ success: true, data: recommendations });
  } catch (error) {
    console.error("Curated recommendations error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load recommendations." });
  }
});

// POST /api/recommendations/similar-users
router.post("/similar-users", async (req, res) => {
  try {
    const actorId = resolveActorId(req);
    const { watchedIds = [], skippedIds = [], limit = 16 } = req.body || {};
    const result = await getSimilarUsersRecommendations({
      userId: actorId,
      watchedIds,
      skippedIds,
      limit: Math.min(24, Math.max(4, Number(limit) || 16)),
    });
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("Similar users recommendations error:", error.message);
    return res.json({ success: true, hasEnoughData: false, matchedUsers: 0, items: [] });
  }
});

module.exports = router;
