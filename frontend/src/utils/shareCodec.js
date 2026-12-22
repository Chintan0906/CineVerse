/**
 * Shareable watchlists are encoded entirely in the URL, so sharing needs no account or database.
 * Format (JSON, then base64url): { v: 1, n: name, d: description, i: [[tmdbId, "m"|"t"], ...], p: "/posterPath.jpg" }
 * The backend route /s/list decodes the same format to render Open Graph preview tags.
 */

const MAX_ITEMS = 100;

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded) {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function posterPathFrom(url) {
  const match = String(url || "").match(/image\.tmdb\.org\/t\/p\/[^/]+(\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp))$/);
  return match ? match[1] : "";
}

export function encodeSharedList(list) {
  const items = (list?.items || [])
    .map((item) => {
      const id = String(item?.tmdbId || item?.id || "");
      if (!/^\d+$/.test(id)) return null;
      return [Number(id), item.mediaType === "tv" || item.isTV ? "t" : "m"];
    })
    .filter(Boolean)
    .slice(0, MAX_ITEMS);
  const payload = {
    v: 1,
    n: String(list?.name || "My list").slice(0, 80),
    d: String(list?.description || "").slice(0, 200),
    i: items,
    p: posterPathFrom(list?.items?.find((it) => posterPathFrom(it?.poster))?.poster),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharedList(encoded) {
  try {
    if (!/^[A-Za-z0-9_-]{4,12000}$/.test(String(encoded || ""))) return null;
    const data = JSON.parse(fromBase64Url(encoded));
    if (!data || data.v !== 1 || !Array.isArray(data.i)) return null;
    return {
      name: String(data.n || "Shared list").slice(0, 80),
      description: String(data.d || "").slice(0, 200),
      items: data.i
        .filter((entry) => Array.isArray(entry) && /^\d+$/.test(String(entry[0])))
        .slice(0, MAX_ITEMS)
        .map(([id, type]) => ({ id: String(id), mediaType: type === "t" ? "tv" : "movie" })),
    };
  } catch {
    return null;
  }
}

/** Full share URL. /s/list serves preview tags for chat apps, then redirects to /shared/list. */
export function buildShareUrl(list) {
  return `${window.location.origin}/s/list?d=${encodeSharedList(list)}`;
}

/** Native share sheet on phones, clipboard elsewhere. Returns "shared" | "copied" | "failed". */
export async function shareLink({ title, text, url }) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return "shared";
    }
  } catch (error) {
    if (error?.name === "AbortError") return "failed";
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
