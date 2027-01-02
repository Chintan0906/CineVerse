const express = require("express");
const router = express.Router();
const { getFlixHQStream } = require("../../services/consumetService");
const { getAnikotoStreamUrl } = require("../../services/anikotoService");

/**
 * GET /api/stream/consumet
 * Query params: title, year, type ('movie' | 'tv'), season, episode
 * Returns direct HLS stream (.m3u8), qualities, and subtitle tracks
 */
router.get("/consumet", async (req, res) => {
  const { title, year, type, season, episode } = req.query;

  if (!title) {
    return res.status(400).json({
      success: false,
      message: "Title query parameter is required.",
    });
  }

  const isTv = type === "tv";
  const sNum = Number.parseInt(season, 10) || 1;
  const eNum = Number.parseInt(episode, 10) || 1;

  try {
    const streamData = await getFlixHQStream(title, year, isTv, sNum, eNum);

    if (!streamData || !streamData.sources || streamData.sources.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No stream sources found via Consumet FlixHQ.",
      });
    }

    res.json({
      success: true,
      data: streamData,
    });
  } catch (error) {
    console.error("Stream route error:", error.message);
    res.status(502).json({
      success: false,
      message: "Failed to extract stream from provider.",
    });
  }
});

/**
 * GET /api/stream/reanime/:anilistId/:episode
 * Proxies ReAnime's public episode-source API
 * (https://reanime.cz/api/flix/<anilistId>/<episode>?mal=<malId>), which
 * returns HD-1/HD-2 server entries whose dataLink points at FlixCloud
 * embeds (?v=1 for HD-1, ?v=2 for HD-2). The upstream API sends no CORS
 * headers, so the browser player resolves links through this route.
 */
const reanimeCache = new Map();
const REANIME_CACHE_TTL = 10 * 60 * 1000;
const RESOLVER_TIMEOUT_MS = 7000;

async function fetchWithTimeout(url, options = {}, timeoutMs = RESOLVER_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

router.get("/reanime/:anilistId/:episode", async (req, res) => {
  const { anilistId, episode } = req.params;
  const eNum = Number.parseInt(episode, 10) || 1;

  if (!/^\d+$/.test(String(anilistId || ""))) {
    return res.status(400).json({
      success: false,
      message: "AniList ID is required.",
    });
  }

  const malParam = /^\d+$/.test(String(req.query.mal || "")) ? String(req.query.mal) : "";
  const mal = malParam ? `?mal=${malParam}` : "";
  const cacheKey = `${anilistId}:${eNum}:${malParam}`;
  const cached = reanimeCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < REANIME_CACHE_TTL) {
    return res.json({ success: true, data: cached.data, cached: true });
  }

  try {
    const upstream = await fetchWithTimeout(
      `https://reanime.cz/api/flix/${anilistId}/${eNum}${mal}`,
      {
        headers: {
          Accept: "application/json",
          Referer: "https://reanime.cz/",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
        },
      }
    );

    if (!upstream.ok) {
      return res.status(502).json({
        success: false,
        message: "Failed to extract stream from ReAnime.",
      });
    }

    const data = await upstream.json();

    if (!data || !Array.isArray(data.servers) || data.servers.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No ReAnime stream servers found for this episode.",
      });
    }

    reanimeCache.set(cacheKey, { ts: Date.now(), data });
    if (reanimeCache.size > 250) {
      const oldestKey = reanimeCache.keys().next().value;
      if (oldestKey) reanimeCache.delete(oldestKey);
    }

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("ReAnime stream route error:", error.message);
    res.status(error.name === "AbortError" ? 504 : 502).json({
      success: false,
      message: error.name === "AbortError"
        ? "ReAnime timed out while resolving this episode."
        : "Failed to extract stream from ReAnime.",
    });
  }
});

/**
 * GET /api/stream/anikoto?title=&season=&episode=&server=&lang=
 * Resolves an AniKoto server embed URL (MegaPlay/VidTube) for an episode
 * through AniKoto's public AJAX chain (search -> episode/list ->
 * server/list -> server?get). See services/anikotoService.js.
 */
router.get("/anikoto", async (req, res) => {
  const { title, server } = req.query;
  const season = Number.parseInt(req.query.season, 10) || 1;
  const episode = Number.parseInt(req.query.episode, 10) || 1;
  const lang = req.query.lang === "dub" ? "dub" : "sub";

  if (!title || !server) {
    return res.status(400).json({
      success: false,
      message: "Title and server query parameters are required.",
    });
  }

  try {
    const data = await getAnikotoStreamUrl({
      title: String(title),
      season,
      episode,
      serverName: String(server),
      lang,
    });

    if (!data?.url) {
      return res.status(404).json({
        success: false,
        message: "No AniKoto stream found for this episode/server.",
      });
    }

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("AniKoto stream route error:", error.message);
    res.status(502).json({
      success: false,
      message: "Failed to extract stream from AniKoto.",
    });
  }
});

/**
 * GET /api/stream/stellar?type=movie|tv&tmdb=&season=&episode=&po=
 * Resolves a signed StellarConductorNexus (VidSrc.sh player) embed URL.
 * The player only serves stellarconductornexus.com/embed/... with a signed
 * ?vs= token (a direct embed returns 404); YTHD's vs_src.php mints that
 * token and returns {"src": "https://stellarconductornexus.com/embed/...?vs=..."}.
 * This route fetches a fresh signed URL and 302-redirects the player iframe
 * to it, so the token is never stale or baked into the frontend bundle.
 */
router.get("/stellar", async (req, res) => {
  const type = req.query.type === "tv" ? "tv" : "movie";
  const tmdb = String(req.query.tmdb || "");
  const season = Number.parseInt(req.query.season, 10) || 1;
  const episode = Number.parseInt(req.query.episode, 10) || 1;

  if (!/^\d+$/.test(tmdb)) {
    return res.status(400).json({
      success: false,
      message: "TMDB id is required.",
    });
  }

  // po is the embedding origin the signed token is bound to; only forward a
  // validated http(s) origin, never an arbitrary upstream target.
  let po = "";
  try {
    const candidate = String(req.query.po || req.headers.origin || "");
    if (candidate) po = new URL(candidate).origin;
  } catch {
    po = "";
  }
  const poParam = po ? `&po=${encodeURIComponent(po)}` : "";

  const upstreamUrl =
    type === "tv"
      ? `https://ythd.org/vs_src.php?type=tv&id=${tmdb}&season=${season}&episode=${episode}${poParam}`
      : `https://ythd.org/vs_src.php?type=movie&id=${tmdb}${poParam}`;

  try {
    const upstream = await fetchWithTimeout(upstreamUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      },
    });

    if (!upstream.ok) {
      return res.status(502).json({
        success: false,
        message: "Failed to extract stream from StellarConductorNexus.",
      });
    }

    const data = await upstream.json().catch(() => null);
    let target;
    try {
      target = new URL(data?.src || "");
    } catch {
      return res.status(502).json({
        success: false,
        message: "Failed to extract stream from StellarConductorNexus.",
      });
    }

    if (target.protocol !== "https:" || target.host !== "stellarconductornexus.com") {
      return res.status(502).json({
        success: false,
        message: "Failed to extract stream from StellarConductorNexus.",
      });
    }

    res.set("Cache-Control", "no-store");
    return res.redirect(302, target.toString());
  } catch (error) {
    console.error("Stellar stream route error:", error.message);
    return res.status(error.name === "AbortError" ? 504 : 502).json({
      success: false,
      message:
        error.name === "AbortError"
          ? "StellarConductorNexus timed out while resolving this title."
          : "Failed to extract stream from StellarConductorNexus.",
    });
  }
});

module.exports = router;
