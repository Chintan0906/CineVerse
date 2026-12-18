const express = require("express");
const router = express.Router();
const { recordActivity } = require("../../services/recommendationService");
const { getUserForSession } = require("../../services/authService");

function resolveActorId(req) {
  const token =
    req.cookies?.cineverse_session ||
    req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((row) => row.startsWith("cineverse_session="))
      ?.split("=")[1];
  const user = token ? getUserForSession(token) : null;
  if (user?.id) return String(user.id);
  const anonId = String(req.body?.profileId || "").trim();
  if (anonId && /^[a-zA-Z0-9_-]{4,64}$/.test(anonId)) {
    return `anon:${anonId}`;
  }
  return "";
}

// POST /api/activity/record
router.post("/record", async (req, res) => {
  try {
    const actorId = resolveActorId(req);
    if (!actorId) {
      return res.status(400).json({ success: false, message: "Missing session or profileId." });
    }
    await recordActivity(actorId, req.body || {});
    return res.json({ success: true });
  } catch (error) {
    console.error("Record activity error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to record activity." });
  }
});

module.exports = router;
