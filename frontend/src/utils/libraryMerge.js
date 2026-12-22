/**
 * Merge two library snapshots (local device vs. server copy) without losing anything.
 * Used by cloud sync when a signed-in user opens CineVerse on another device.
 */

const idOf = (item) => String(item?.tmdbId || item?.id || "");

function unionBy(primary = [], secondary = [], keyFn, pick = (a) => a) {
  const map = new Map();
  for (const item of [...(primary || []), ...(secondary || [])]) {
    const key = keyFn(item);
    if (!key) continue;
    map.set(key, map.has(key) ? pick(map.get(key), item) : item);
  }
  return Array.from(map.values());
}

function mergeLists(localLists = [], remoteLists = []) {
  const remoteById = new Map((remoteLists || []).map((l) => [l.id, l]));
  const merged = (localLists || []).map((list) => {
    const remote = remoteById.get(list.id);
    if (!remote) return list;
    remoteById.delete(list.id);
    return {
      ...remote,
      ...list,
      items: unionBy(list.items, remote.items, idOf),
    };
  });
  return [...merged, ...remoteById.values()];
}

function mergeHistory(local = [], remote = []) {
  return unionBy(local, remote, idOf, (a, b) => {
    const newer = (Number(b.watchedAt) || 0) > (Number(a.watchedAt) || 0) ? b : a;
    const episodes = new Set([...(a.watchedEpisodes || []), ...(b.watchedEpisodes || [])]);
    return { ...newer, watchedEpisodes: Array.from(episodes) };
  }).sort((a, b) => (Number(b.watchedAt) || 0) - (Number(a.watchedAt) || 0));
}

function mergeRatings(local = {}, remote = {}) {
  const result = { ...(remote || {}) };
  for (const [id, entry] of Object.entries(local || {})) {
    const other = result[id];
    const stamp = (e) => Math.max(Number(e?.ratedAt) || 0, Number(e?.reviewedAt) || 0);
    result[id] = !other || stamp(entry) >= stamp(other) ? entry : other;
  }
  return result;
}

export function mergeLibraries(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  return {
    ...remote,
    ...local,
    lists: mergeLists(local.lists, remote.lists),
    history: mergeHistory(local.history, remote.history),
    ratings: mergeRatings(local.ratings, remote.ratings),
    followedActors: unionBy(local.followedActors, remote.followedActors, (a) => String(a?.id || "")),
    skippedTitles: unionBy(local.skippedTitles, remote.skippedTitles, (a) => String(a?.id || "")),
    reminders: unionBy(local.reminders, remote.reminders, (r) => r?.key, (a, b) => ({
      ...a,
      notifiedAt: Math.max(Number(a.notifiedAt) || 0, Number(b.notifiedAt) || 0),
    })),
    watchLog: unionBy(local.watchLog, remote.watchLog, (e) => e?.key)
      .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
      .slice(0, 3000),
    // Recomputed from lists by useLibrary on read
    watchlist: undefined,
    updatedAt: Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0),
  };
}

export function mergeProfiles(local, remote) {
  if (!remote?.list) return local;
  const list = unionBy(local.list, remote.list, (p) => p?.id, (a, b) =>
    (Number(remote.updatedAt) || 0) > (Number(local.updatedAt) || 0) ? b : a
  );
  return { ...local, list, updatedAt: Math.max(Number(local.updatedAt) || 0, Number(remote.updatedAt) || 0) };
}

export function mergePreferences(local, remote) {
  if (!remote) return local;
  return (Number(remote.updatedAt) || 0) > (Number(local.updatedAt) || 0) ? { ...local, ...remote } : local;
}
