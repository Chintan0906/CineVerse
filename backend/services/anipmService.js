// AniPM (anipm.pk) Settlar source resolution, reversing its public API flow:
//   1. GET /api/anime/playback-bootstrap/anilist/<anilistId>?ep=<ep>&lang=<lang>
//      -> { settlarSelection, ... }
//   2. GET /api/anime/settlar/session?selection=<token>&provider=anipm&ep=<ep>&channel=<lang>
//      -> { embedUrl, expiresAt, provider }   (embedUrl on embed.settlar.io)
const ANIPM_BASE = "https://anipm.pk";

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", Referer: `${ANIPM_BASE}/` },
  });
  if (!response.ok) {
    throw new Error(`AniPM upstream ${response.status} for ${url}`);
  }
  return response.json();
}

async function getAnipmSettlarEmbedUrl({ anilistId, episode, lang }) {
  const epNum = Number.parseInt(episode, 10) || 1;
  const channel = lang === "dub" ? "dub" : "sub";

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

  return {
    embedUrl,
    expiresAt: session?.expiresAt ?? null,
    provider: session?.provider || "anipm",
    lang: channel,
    episode: epNum,
  };
}

module.exports = { getAnipmSettlarEmbedUrl };
