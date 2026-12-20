// AniKoto (anikototv.bz) source resolution, reversing its public AJAX flow:
//   1. GET /ajax/anime/search?keyword=        -> result.html with /watch/<slug> links
//   2. GET /watch/<slug>                      -> show id (data-id on .watch-wrap)
//   3. GET /ajax/episode/list/<showId>        -> episode anchors (data-num, data-ids)
//   4. GET /ajax/server/list?servers=<ids>    -> .servers groups (sub/dub) with
//                                               li[data-sv-id][data-link-id] server names
//   5. GET /ajax/server?get=<link-id>         -> { result: { url, skip_data } }
//      (embed page URLs on megaplay.buzz / vidtube.site)
const ANIKOTO_BASE = "https://anikototv.bz";

const AJAX_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
  "X-Requested-With": "XMLHttpRequest",
  Accept: "application/json, text/javascript, */*; q=0.01",
};

const ANIKOTO_TIMEOUT_MS = 7000;
const showCache = new Map();       // title:season -> { ts, slug, showId, watchUrl }
const epMapCache = new Map();      // showId -> { ts, map: Map<epNum, epIds> }
const streamCache = new Map();     // title:season:ep:server:lang -> { ts, data }
const SHOW_TTL = 30 * 60 * 1000;
const EP_TTL = 15 * 60 * 1000;
const STREAM_TTL = 5 * 60 * 1000;

async function fetchText(url, referer) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ANIKOTO_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { ...AJAX_HEADERS, ...(referer ? { Referer: referer } : {}) },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`AniKoto upstream ${response.status} for ${url}`);
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

function slugifyTitle(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pickShowSlug(html, title, season) {
  const hrefs = [...html.matchAll(/href="([^"]*\/watch\/([^"/]+))"/gi)].map((m) => m[2]);
  const slugs = [...new Set(hrefs)].filter((s) => s && s !== "watch2gether");
  if (slugs.length === 0) return null;

  const baseSlug = slugifyTitle(title).replace(/-season-\d+.*$/, "").replace(/-\d{4}$/, "");
  let candidates = slugs;
  const seasonNum = Number.parseInt(season, 10) || 1;
  if (seasonNum > 1) {
    const seasonMatches = slugs.filter(
      (s) =>
        s.includes(`season-${seasonNum}`) ||
        s.includes(`season-${seasonNum}-`) ||
        s.endsWith(`-${seasonNum}`)
    );
    if (seasonMatches.length > 0) candidates = seasonMatches;
  }

  const exact = candidates.find((s) => s === baseSlug);
  if (exact) return exact;
  const prefixed = candidates
    .filter((s) => s === baseSlug || s.startsWith(`${baseSlug}-`))
    .sort((a, b) => a.length - b.length);
  return prefixed[0] || candidates[0];
}

async function getAnikotoStreamUrl({ title, season, episode, serverName, lang }) {
  const seasonNum = Number.parseInt(season, 10) || 1;
  const epNum = Number.parseInt(episode, 10) || 1;
  const langKey = lang === "dub" ? "dub" : "sub";
  const normTitle = String(title || "").trim().toLowerCase();

  const streamKey = `${normTitle}:${seasonNum}:${epNum}:${serverName}:${langKey}`;
  const cachedStream = streamCache.get(streamKey);
  if (cachedStream && Date.now() - cachedStream.ts < STREAM_TTL) {
    return cachedStream.data;
  }

  // 1-2. Resolve & cache show slug + numeric show id.
  const showKey = `${normTitle}:${seasonNum}`;
  let showMeta = showCache.get(showKey);
  if (!showMeta || Date.now() - showMeta.ts >= SHOW_TTL) {
    const searchBody = await fetchText(
      `${ANIKOTO_BASE}/ajax/anime/search?keyword=${encodeURIComponent(title)}`,
      `${ANIKOTO_BASE}/`
    );
    let searchHtml = searchBody;
    try {
      const parsed = JSON.parse(searchBody);
      searchHtml = parsed?.result?.html || searchBody;
    } catch {}
    const slug = pickShowSlug(searchHtml, title, seasonNum);
    if (!slug) return null;

    const watchUrl = `${ANIKOTO_BASE}/watch/${slug}`;
    const watchHtml = await fetchText(watchUrl, `${ANIKOTO_BASE}/`);
    const showIdMatch = watchHtml.match(/data-id="(\d+)"/);
    if (!showIdMatch) return null;
    showMeta = { ts: Date.now(), slug, showId: showIdMatch[1], watchUrl };
    showCache.set(showKey, showMeta);
    if (showCache.size > 200) showCache.delete(showCache.keys().next().value);
  }

  const { slug, showId, watchUrl } = showMeta;

  // 3. Episode list (cached per showId): find this episode's server-list token.
  let epEntry = epMapCache.get(showId);
  if (!epEntry || Date.now() - epEntry.ts >= EP_TTL) {
    const epBody = await fetchText(`${ANIKOTO_BASE}/ajax/episode/list/${showId}`, watchUrl);
    const epMap = new Map();
    try {
      const epJson = JSON.parse(epBody);
      const epHtml = epJson?.result || "";
      const anchorRe = /<a[^>]*data-num="([^"]+)"[^>]*data-ids="([^"]+)"[^>]*>/gi;
      let m;
      while ((m = anchorRe.exec(epHtml)) !== null) {
        epMap.set(m[1], m[2]);
      }
    } catch {}
    epEntry = { ts: Date.now(), map: epMap };
    epMapCache.set(showId, epEntry);
    if (epMapCache.size > 200) epMapCache.delete(epMapCache.keys().next().value);
  }

  const epIds = epEntry.map.get(String(epNum));
  if (!epIds) return null;

  // 4. Server list for the episode: find the requested server in the lang group.
  const listBody = await fetchText(
    `${ANIKOTO_BASE}/ajax/server/list?servers=${encodeURIComponent(epIds)}`,
    watchUrl
  );
  const listJson = JSON.parse(listBody);
  const listHtml = listJson?.result || "";
  const groupRe = /<div class="type" data-type="([^"]+)"[^>]*>([\s\S]*?)<\/ul>/gi;
  let linkId = null;
  let gm;
  while ((gm = groupRe.exec(listHtml)) !== null) {
    if (gm[1] !== langKey) continue;
    const liRe = /<li[^>]*data-link-id="([^"]+)"[^>]*>([\s\S]*?)<\/li>/gi;
    let lm;
    while ((lm = liRe.exec(gm[2])) !== null) {
      const name = lm[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (name === serverName) {
        linkId = lm[1];
        break;
      }
    }
    if (linkId) break;
  }
  if (!linkId) return null;

  // 5. Resolve the embed URL for the chosen server.
  const getBody = await fetchText(
    `${ANIKOTO_BASE}/ajax/server?get=${encodeURIComponent(linkId)}`,
    watchUrl
  );
  const getJson = JSON.parse(getBody);
  const url = getJson?.result?.url || null;
  if (!url) return null;

  const result = {
    url,
    serverName,
    lang: langKey,
    showSlug: slug,
    episode: epNum,
  };
  streamCache.set(streamKey, { ts: Date.now(), data: result });
  if (streamCache.size > 300) streamCache.delete(streamCache.keys().next().value);
  return result;
}

module.exports = { getAnikotoStreamUrl };
