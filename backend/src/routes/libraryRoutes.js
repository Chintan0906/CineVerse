const express = require("express");
const db = require("../sqlite");
const { requireUser } = require("../middleware/session");

const router = express.Router();
const MAX_BYTES = 1.5 * 1024 * 1024;

// GET /api/library -> the signed-in user's synced library blob (profiles, lists, history, ratings...)
router.get("/", requireUser, (req, res) => {
  const row = db
    .prepare("SELECT data, updated_at FROM user_libraries WHERE user_id = ?")
    .get(req.user.id);
  if (!row) return res.json({ success: true, data: null, updatedAt: 0 });
  let data = null;
  try {
    data = JSON.parse(row.data);
  } catch {
    data = null;
  }
  return res.json({ success: true, data, updatedAt: row.updated_at });
});

// PUT /api/library { data } -> replace the stored blob (the client merges before pushing)
router.put("/", requireUser, (req, res) => {
  const data = req.body?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return res.status(400).json({ success: false, message: "Library data must be an object." });
  }
  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized, "utf8") > MAX_BYTES) {
    return res.status(413).json({ success: false, message: "Library is too large to sync." });
  }
  const now = Date.now();
  db.prepare(`
    INSERT INTO user_libraries (user_id, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `).run(req.user.id, serialized, now);
  return res.json({ success: true, updatedAt: now });
});

module.exports = router;
