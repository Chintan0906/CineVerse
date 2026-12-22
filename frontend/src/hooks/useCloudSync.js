import { useEffect, useState } from "react";
import { apiFetch } from "../services/apiBase";
import {
  PREFS_CHANGE_EVENT,
  PROFILE_CHANGE_EVENT,
  readPreferences,
  readProfiles,
  writePreferences,
  writeProfiles,
} from "./usePreferences";
import { LIBRARY_CHANGE_EVENT, readLibraryForProfile, writeLibraryForProfile } from "./useLibrary";
import { mergeLibraries, mergePreferences, mergeProfiles } from "../utils/libraryMerge";

/**
 * Optional cloud sync. Signed-out users keep everything in this browser.
 * Signed-in users get their profiles, lists, history, ratings and reminders copied to the server
 * and merged on every device they sign in on.
 */

let status = { state: "local", lastSyncedAt: 0, error: "" };
const listeners = new Set();
function setStatus(patch) {
  status = { ...status, ...patch };
  listeners.forEach((fn) => fn(status));
}

export function useSyncStatus() {
  const [value, setValue] = useState(status);
  useEffect(() => {
    listeners.add(setValue);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}

function collectSnapshot() {
  const profiles = readProfiles();
  const libraries = {};
  for (const profile of profiles.list) {
    const lib = readLibraryForProfile(profile.id);
    if (lib) libraries[profile.id] = lib;
  }
  return { version: 1, profiles, preferences: readPreferences(), libraries };
}

let applyingRemote = false;

function applyRemote(remote) {
  if (!remote || remote.version !== 1) return;
  applyingRemote = true;
  try {
    const profiles = mergeProfiles(readProfiles(), remote.profiles);
    writeProfiles(profiles, { keepTimestamp: true });
    writePreferences(mergePreferences(readPreferences(), remote.preferences), { keepTimestamp: true });
    for (const profile of profiles.list) {
      const merged = mergeLibraries(readLibraryForProfile(profile.id), remote.libraries?.[profile.id]);
      if (merged) writeLibraryForProfile(profile.id, merged);
    }
  } finally {
    applyingRemote = false;
  }
}

export function useCloudSync(user) {
  const userId = user?.id || null;

  useEffect(() => {
    if (!userId) {
      setStatus({ state: "local", error: "" });
      return undefined;
    }

    let cancelled = false;
    let timer = 0;
    let ready = false;

    const push = async () => {
      if (cancelled) return;
      setStatus({ state: "syncing" });
      try {
        const result = await apiFetch("/library", {
          method: "PUT",
          body: JSON.stringify({ data: collectSnapshot() }),
          timeoutMs: 15000,
        });
        if (!cancelled) setStatus({ state: "synced", lastSyncedAt: result.updatedAt || Date.now(), error: "" });
      } catch (error) {
        if (!cancelled) setStatus({ state: "error", error: error.message });
      }
    };

    const schedulePush = () => {
      if (!ready || applyingRemote) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(push, 2000);
    };

    (async () => {
      setStatus({ state: "syncing" });
      try {
        const result = await apiFetch("/library", { timeoutMs: 15000 });
        if (cancelled) return;
        if (result.data) applyRemote(result.data);
        ready = true;
        await push();
      } catch (error) {
        if (!cancelled) setStatus({ state: "error", error: error.message });
        ready = true;
      }
    })();

    window.addEventListener(LIBRARY_CHANGE_EVENT, schedulePush);
    window.addEventListener(PREFS_CHANGE_EVENT, schedulePush);
    window.addEventListener(PROFILE_CHANGE_EVENT, schedulePush);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener(LIBRARY_CHANGE_EVENT, schedulePush);
      window.removeEventListener(PREFS_CHANGE_EVENT, schedulePush);
      window.removeEventListener(PROFILE_CHANGE_EVENT, schedulePush);
    };
  }, [userId]);
}
