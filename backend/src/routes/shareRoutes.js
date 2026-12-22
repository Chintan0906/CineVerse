const express = require("express");

const router = express.Router();

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// Mirrors frontend/src/utils/shareCodec.js
function decodeList(encoded) {
  if (!/^[A-Za-z0-9_-]{4,12000}$/.test(encoded)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!data || data.v !== 1 || !Array.isArray(data.i)) return null;
    return {
      name: String(data.n || "Shared list").slice(0, 80),
      description: String(data.d || "").slice(0, 200),
      count: data.i.length,
      poster: /^\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(String(data.p || "")) ? data.p : "",
    };
  } catch {
    return null;
  }
}

// GET /s/list?d=<encoded>
// Link-preview crawlers (WhatsApp, Instagram, X, Slack) don't run JavaScript, so this
// returns a tiny HTML page with Open Graph tags and then sends browsers to the SPA.
router.get("/list", (req, res) => {
  const encoded = String(req.query.d || "");
  const list = decodeList(encoded);
  const target = list ? `/shared/list?d=${encoded}` : "/";
  const title = list ? `${list.name} · CineVerse watchlist` : "CineVerse";
  const description = list
    ? list.description || `${list.count} ${list.count === 1 ? "title" : "titles"} picked on CineVerse.`
    : "Discover movies and series on CineVerse.";
  const image = list?.poster ? `https://image.tmdb.org/t/p/w780${list.poster}` : "";

  res.set("Content-Type", "text/html; charset=utf-8");
  res.set("Cache-Control", "public, max-age=3600");
  res.send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CineVerse">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ""}
<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(target)}">
</head>
<body style="background:#08090d;color:#f5f5f7;font-family:system-ui,sans-serif">
<p>Opening <a style="color:#75e3cd" href="${escapeHtml(target)}">${escapeHtml(title)}</a>…</p>
</body>
</html>`);
});

module.exports = router;
