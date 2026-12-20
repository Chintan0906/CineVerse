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

async function fetchText(url, referer) {
  const response = await fetch(url, {
    headers: { ...AJAX_HEADERS, ...(referer ? { Referer: referer } : {}) },
  });
  if (!response.ok) {
    throw new Error(`AniKoto upstream ${response.status} for ${url}`);
  }
  return response.text();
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
  const epNum = Number.parseInt(episode, 10) || 1;
  const langKey = lang === "dub" ? "dub" : "sub";

  // 1. Search the show and pick its watch slug.
  const searchBody = await fetchText(
    `${ANIKOTO_BASE}/ajax/anime/search?keyword=${encodeURIComponent(title)}`,
    `${ANIKOTO_BASE}/`
  );
  let searchHtml = searchBody;
  try {
    const parsed = JSON.parse(searchBody);
    searchHtml = parsed?.result?.html || searchBody;
  } catch {}
  const slug = pickShowSlug(searchHtml, title, season);
  if (!slug) return null;

  // 2. Watch page carries the numeric show id.
  const watchUrl = `${ANIKOTO_BASE}/watch/${slug}`;
  const watchHtml = await fetchText(watchUrl, `${ANIKOTO_BASE}/`);
  const showIdMatch = watchHtml.match(/data-id="(\d+)"/);
  if (!showIdMatch) return null;
  const showId = showIdMatch[1];

  // 3. Episode list: find this episode's encrypted server-list token.
  const epBody = await fetchText(`${ANIKOTO_BASE}/ajax/episode/list/${showId}`, watchUrl);
  let epIds = null;
  try {
    const epJson = JSON.parse(epBody);
    const epHtml = epJson?.result || "";
    const anchorRe = /<a[^>]*data-num="([^"]+)"[^>]*data-ids="([^"]+)"[^>]*>/gi;
    let m;
    while ((m = anchorRe.exec(epHtml)) !== null) {
      if (m[1] === String(epNum)) {
        epIds = m[2];
        break;
      }
    }
  } catch {}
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

  return {
    url,
    serverName,
    lang: langKey,
    showSlug: slug,
    episode: epNum,
  };
}

module.exports = { getAnikotoStreamUrl };
