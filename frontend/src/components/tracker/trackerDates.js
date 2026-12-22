import { todayIso } from "../../utils/reminders";

/** Parse "YYYY-MM-DD" as a local calendar date (avoids the UTC shift of new Date("YYYY-MM-DD")). */
export function parseIsoDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addDaysIso(iso, days) {
  const date = parseIsoDate(iso) || new Date();
  date.setDate(date.getDate() + days);
  return todayIso(date);
}

/** "Today", "Tomorrow", "Yesterday", "Fri 14 Mar" (year added when it isn't the current one). */
export function dayHeading(iso, today = todayIso()) {
  if (iso === today) return "Today";
  if (iso === addDaysIso(today, 1)) return "Tomorrow";
  if (iso === addDaysIso(today, -1)) return "Yesterday";
  const date = parseIsoDate(iso);
  if (!date) return "Date not announced";
  const sameYear = date.getFullYear() === (parseIsoDate(today) || new Date()).getFullYear();
  const label = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return sameYear ? label.replace(",", "") : `${label.replace(",", "")} ${date.getFullYear()}`;
}

/** Group items by an ISO date key; returns [{ date, items }] sorted by date. */
export function groupByDate(items, getDate, { descending = false } = {}) {
  const map = new Map();
  for (const item of items) {
    const date = getDate(item);
    if (!date) continue;
    if (!map.has(date)) map.set(date, []);
    map.get(date).push(item);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (descending ? b.localeCompare(a) : a.localeCompare(b)))
    .map(([date, groupItems]) => ({ date, items: groupItems }));
}

export function episodeCode(season, episode) {
  return season && episode ? `S${season}:E${episode}` : "";
}

export function detailsPath(id, mediaType) {
  return mediaType === "tv" ? `/movie/${id}?type=tv` : `/movie/${id}`;
}
