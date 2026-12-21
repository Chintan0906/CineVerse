// AniPM (anipm.pk) Settlar source resolution, reversing its public API flow:
//   1. GET /api/anime/playback-bootstrap/anilist/<anilistId>?ep=<ep>&lang=<lang>
//      -> { settlarSelection, ... }
//   2. GET /api/anime/settlar/session?selection=<token>&provider=anipm&ep=<ep>&channel=<lang>
//      -> { embedUrl, expiresAt, provider }   (embedUrl on embed.settlar.io)
const ANIPM_BASE = "https://anipm.pk";
const ANIPM_TIMEOUT_MS = 7000;
const anipmCache = new Map();
const ANIPM_MAX_TTL_MS = 5 * 60 * 1000;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ANIPM_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Origin: ANIPM_BASE,
        Referer: `${ANIPM_BASE}/`,
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`AniPM upstream ${response.status} for ${url}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getAnipmSettlarEmbedUrl({ anilistId, episode, lang }) {
  const epNum = Number.parseInt(episode, 10) || 1;
  const channel = lang === "dub" ? "dub" : "sub";
  const cacheKey = `${anilistId}:${epNum}:${channel}`;
  const cached = anipmCache.get(cacheKey);
  if (cached && Date.now() < cached.validUntil) {
    return cached.data;
  }

  const bootstrap = await fetchJson(
    `${ANIPM_BASE}/api/anime/playback-bootstrap/anilist/${anilistId}?ep=${epNum}&lang=${channel}`
  );
  const selection = bootstrap?.settlarSelection;
  if (!selection) return null;

  const params = new URLSearchParams({
    selection,
    provider: "anipm",
    ep: String(epNum),
    channel,
    telemetry: "0",
  });
  const session = await fetchJson(
    `${ANIPM_BASE}/api/anime/settlar/session?${params.toString()}`
  );

  const embedUrl = session?.embedUrl || null;
  if (!embedUrl || !embedUrl.startsWith("https://embed.settlar.io/")) return null;

  const result = {
    embedUrl,
    expiresAt: session?.expiresAt ?? null,
    provider: session?.provider || "anipm",
    lang: channel,
    episode: epNum,
  };
  const expMs = session?.expiresAt ? new Date(session.expiresAt).getTime() - 60000 : 0;
  const validUntil = expMs > Date.now()
    ? Math.min(expMs, Date.now() + ANIPM_MAX_TTL_MS)
    : Date.now() + ANIPM_MAX_TTL_MS;
  anipmCache.set(cacheKey, { validUntil, data: result });
  if (anipmCache.size > 200) anipmCache.delete(anipmCache.keys().next().value);
  return result;
}

module.exports = { getAnipmSettlarEmbedUrl };
