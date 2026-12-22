const crypto = require("node:crypto");
const express = require("express");
const db = require("../sqlite");

const router = express.Router();

const MAX_OPTIONS = 10;
const idPattern = /^[a-zA-Z0-9_-]{6,32}$/;
const voterPattern = /^[a-zA-Z0-9_-]{4,64}$/;

const hash = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");
const cleanText = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function sanitizeOption(raw) {
  if (!raw || typeof raw !== "object") return null;
  const tmdbId = String(raw.tmdbId ?? raw.id ?? "").trim();
  if (!/^\d{1,10}$/.test(tmdbId)) return null;
  const mediaType = raw.mediaType === "tv" ? "tv" : "movie";
  const poster = String(raw.poster || "");
  return {
    id: `${mediaType}-${tmdbId}`,
    tmdbId,
    mediaType,
    title: cleanText(raw.title || "Untitled", 120),
    year: cleanText(raw.year, 4),
    // Only keep TMDB-hosted images so the page never loads arbitrary URLs
    poster: /^https:\/\/image\.tmdb\.org\//.test(poster) ? poster.slice(0, 300) : "",
  };
}

function loadParty(id, voterId) {
  const party = db.prepare("SELECT * FROM watch_parties WHERE id = ?").get(id);
  if (!party) return null;
  const votes = db
    .prepare("SELECT voter_id, voter_name, option_id, voted_at FROM watch_party_votes WHERE party_id = ? ORDER BY voted_at")
    .all(id);
  let options = [];
  try {
    options = JSON.parse(party.options);
  } catch {
    options = [];
  }
  const tally = Object.fromEntries(options.map((o) => [o.id, 0]));
  for (const v of votes) if (v.option_id in tally) tally[v.option_id] += 1;
  return {
    id: party.id,
    title: party.title,
    hostName: party.host_name,
    note: party.note,
    scheduledAt: party.scheduled_at,
    createdAt: party.created_at,
    finalOptionId: party.final_option_id,
    options: options.map((o) => ({ ...o, votes: tally[o.id] || 0 })),
    voters: votes.map((v) => ({ name: v.voter_name || "Guest", optionId: v.option_id })),
    myVote: voterId ? votes.find((v) => v.voter_id === voterId)?.option_id || null : null,
  };
}

// POST /api/parties { title, hostName, note, scheduledAt, options: [{tmdbId, mediaType, title, year, poster}] }
router.post("/", (req, res) => {
  const body = req.body || {};
  const title = cleanText(body.title, 80);
  const options = [];
  const seen = new Set();
  for (const raw of Array.isArray(body.options) ? body.options : []) {
    const option = sanitizeOption(raw);
    if (option && !seen.has(option.id)) {
      seen.add(option.id);
      options.push(option);
    }
    if (options.length >= MAX_OPTIONS) break;
  }
  if (title.length < 2) return res.status(400).json({ success: false, message: "Give the watch party a name." });
  if (options.length < 1) return res.status(400).json({ success: false, message: "Add at least one title to vote on." });

  const scheduledAt = Number(body.scheduledAt);
  const id = crypto.randomBytes(6).toString("base64url");
  const hostKey = crypto.randomBytes(18).toString("base64url");
  db.prepare(`
    INSERT INTO watch_parties (id, host_key_hash, title, host_name, note, scheduled_at, options, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    hash(hostKey),
    title,
    cleanText(body.hostName, 40),
    cleanText(body.note, 280),
    Number.isFinite(scheduledAt) && scheduledAt > 0 ? Math.round(scheduledAt) : null,
    JSON.stringify(options),
    Date.now()
  );
  return res.status(201).json({ success: true, id, hostKey, party: loadParty(id) });
});

// GET /api/parties/:id?voterId=
router.get("/:id", (req, res) => {
  if (!idPattern.test(req.params.id)) return res.status(400).json({ success: false, message: "Invalid party link." });
  const voterId = voterPattern.test(String(req.query.voterId || "")) ? String(req.query.voterId) : "";
  const party = loadParty(req.params.id, voterId);
  if (!party) return res.status(404).json({ success: false, message: "This watch party doesn't exist or has expired." });
  return res.json({ success: true, party });
});

// POST /api/parties/:id/vote { voterId, voterName, optionId }
router.post("/:id/vote", (req, res) => {
  const { id } = req.params;
  const voterId = String(req.body?.voterId || "");
  const optionId = String(req.body?.optionId || "");
  if (!idPattern.test(id) || !voterPattern.test(voterId)) {
    return res.status(400).json({ success: false, message: "Invalid vote." });
  }
  const party = loadParty(id, voterId);
  if (!party) return res.status(404).json({ success: false, message: "Watch party not found." });
  if (party.finalOptionId) return res.status(409).json({ success: false, message: "The host already locked in a pick." });
  if (!party.options.some((o) => o.id === optionId)) {
    return res.status(400).json({ success: false, message: "That title isn't part of this vote." });
  }
  db.prepare(`
    INSERT INTO watch_party_votes (party_id, voter_id, voter_name, option_id, voted_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(party_id, voter_id) DO UPDATE SET option_id = excluded.option_id,
      voter_name = excluded.voter_name, voted_at = excluded.voted_at
  `).run(id, voterId, cleanText(req.body?.voterName, 40) || "Guest", optionId, Date.now());
  return res.json({ success: true, party: loadParty(id, voterId) });
});

// POST /api/parties/:id/finalize { hostKey, optionId|null }
router.post("/:id/finalize", (req, res) => {
  const { id } = req.params;
  if (!idPattern.test(id)) return res.status(400).json({ success: false, message: "Invalid party link." });
  const row = db.prepare("SELECT host_key_hash FROM watch_parties WHERE id = ?").get(id);
  if (!row) return res.status(404).json({ success: false, message: "Watch party not found." });
  const given = Buffer.from(hash(req.body?.hostKey || ""), "hex");
  const expected = Buffer.from(row.host_key_hash, "hex");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ success: false, message: "Only the host can lock in the pick." });
  }
  const optionId = req.body?.optionId ? String(req.body.optionId) : null;
  const party = loadParty(id);
  if (optionId && !party.options.some((o) => o.id === optionId)) {
    return res.status(400).json({ success: false, message: "That title isn't part of this vote." });
  }
  db.prepare("UPDATE watch_parties SET final_option_id = ? WHERE id = ?").run(optionId, id);
  return res.json({ success: true, party: loadParty(id) });
});

module.exports = router;
