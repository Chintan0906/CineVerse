import { useCallback, useEffect, useState } from "react";

/**
 * Device-level preferences and Netflix-style local profiles.
 * Everything works signed out; when signed in, useCloudSync copies these to the server.
 */

const PREFS_KEY = "cineverse.preferences.v1";
const PROFILES_KEY = "cineverse.profiles.v1";
export const PREFS_CHANGE_EVENT = "cineverse:preferences-change";
export const PROFILE_CHANGE_EVENT = "cineverse:profile-change";

export const DEFAULT_PROFILE_ID = "default";
export const PROFILE_COLORS = ["#75e3cd", "#f59e0b", "#ef4444", "#8b5cf6", "#3b82f6", "#ec4899", "#22c55e"];

export const LANGUAGE_OPTIONS = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" },
  { code: "bn", label: "Bengali" },
  { code: "mr", label: "Marathi" },
  { code: "pa", label: "Punjabi" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
];

export const REGION_OPTIONS = [
  { code: "IN", label: "India" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "AE", label: "United Arab Emirates" },
  { code: "SG", label: "Singapore" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "JP", label: "Japan" },
  { code: "KR", label: "South Korea" },
];

function guessRegion() {
  try {
    const locale = navigator.language || "";
    const match = locale.match(/-([A-Z]{2})$/i);
    const code = match ? match[1].toUpperCase() : "";
    if (REGION_OPTIONS.some((r) => r.code === code)) return code;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (/Kolkata|Calcutta/.test(tz)) return "IN";
  } catch {
    /* fall through */
  }
  return "IN";
}

const DEFAULT_PREFERENCES = {
  theme: "dark", // "dark" | "light" | "system"
  motion: "system", // "system" | "reduce" | "full"
  region: "IN",
  languages: [], // ISO 639-1 codes
  services: [], // TMDB watch provider IDs
  snow: true, // falling snow on the home page
  onboarded: false,
  updatedAt: 0,
};

function safeParse(raw, fallback) {
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : fallback;
  } catch {
    return fallback;
  }
}

export function readPreferences() {
  const saved = safeParse(window.localStorage.getItem(PREFS_KEY), {});
  return {
    ...DEFAULT_PREFERENCES,
    region: guessRegion(),
    ...saved,
    languages: Array.isArray(saved.languages) ? saved.languages.map(String) : [],
    services: Array.isArray(saved.services) ? saved.services.map(Number).filter(Number.isFinite) : [],
  };
}

export function writePreferences(patch, { silent = false, keepTimestamp = false } = {}) {
  const next = { ...readPreferences(), ...patch };
  if (!keepTimestamp) next.updatedAt = Date.now();
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("Unable to save preferences:", error);
  }
  if (!silent) window.dispatchEvent(new Event(PREFS_CHANGE_EVENT));
  return next;
}

function defaultProfiles() {
  return {
    activeId: DEFAULT_PROFILE_ID,
    list: [{ id: DEFAULT_PROFILE_ID, name: "Me", color: PROFILE_COLORS[0], kids: false, createdAt: 0 }],
    updatedAt: 0,
  };
}

export function readProfiles() {
  const saved = safeParse(window.localStorage.getItem(PROFILES_KEY), null);
  if (!saved || !Array.isArray(saved.list) || saved.list.length === 0) return defaultProfiles();
  const list = saved.list
    .filter((p) => p && typeof p.id === "string" && /^[a-z0-9-]{1,24}$/i.test(p.id))
    .map((p) => ({
      id: p.id,
      name: String(p.name || "Profile").slice(0, 24),
      color: p.color || PROFILE_COLORS[0],
      kids: Boolean(p.kids),
      createdAt: Number(p.createdAt) || 0,
    }));
  if (!list.some((p) => p.id === DEFAULT_PROFILE_ID)) list.unshift(defaultProfiles().list[0]);
  const activeId = list.some((p) => p.id === saved.activeId) ? saved.activeId : DEFAULT_PROFILE_ID;
  return { activeId, list, updatedAt: Number(saved.updatedAt) || 0 };
}

export function writeProfiles(next, { silent = false, keepTimestamp = false } = {}) {
  const value = { ...next, updatedAt: keepTimestamp ? next.updatedAt || 0 : Date.now() };
  try {
    window.localStorage.setItem(PROFILES_KEY, JSON.stringify(value));
  } catch (error) {
    console.error("Unable to save profiles:", error);
  }
  if (!silent) window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  return value;
}

export function getActiveProfile() {
  const profiles = readProfiles();
  return profiles.list.find((p) => p.id === profiles.activeId) || profiles.list[0];
}

/** localStorage key holding the active profile's library. The default profile keeps the original key. */
export function getLibraryStorageKey(profileId = readProfiles().activeId) {
  return profileId === DEFAULT_PROFILE_ID ? "cineverse.library.v1" : `cineverse.library.v1:${profileId}`;
}

/**
 * Extra TMDB /discover params for the active profile.
 * Kids profiles only see titles certified U / PG (via US certifications, which TMDB fills most reliably).
 */
export function getDiscoverSafetyParams(mediaType = "movie") {
  const profile = getActiveProfile();
  if (!profile?.kids) return { include_adult: false };
  if (mediaType === "tv") return { include_adult: false, with_genres: "10762|10751|16" };
  return { include_adult: false, certification_country: "US", "certification.lte": "PG" };
}

/**
 * Merge the active profile's safety rules into a TMDB /discover params object.
 * Use this instead of spreading getDiscoverSafetyParams() when you also set with_genres.
 */
export function applyDiscoverSafety(params = {}, mediaType = "movie") {
  const profile = getActiveProfile();
  const next = { ...params, include_adult: false };
  if (!profile?.kids) return next;
  if (mediaType === "tv") {
    if (!next.with_genres) next.with_genres = "10762|10751";
    // Crime, Horror, Thriller, Romance, Soap, War & Politics
    next.without_genres = [next.without_genres, "80,27,53,10749,10766,10768"].filter(Boolean).join(",");
    return next;
  }
  next.certification_country = "US";
  next["certification.lte"] = "PG";
  return next;
}

export function isKidsProfileActive() {
  return Boolean(getActiveProfile()?.kids);
}

export function usePreferences() {
  const [preferences, setPreferencesState] = useState(readPreferences);
  const [profiles, setProfilesState] = useState(readProfiles);

  useEffect(() => {
    const refreshPrefs = () => setPreferencesState(readPreferences());
    const refreshProfiles = () => setProfilesState(readProfiles());
    const onStorage = (event) => {
      if (event.key === PREFS_KEY) refreshPrefs();
      if (event.key === PROFILES_KEY) refreshProfiles();
    };
    window.addEventListener(PREFS_CHANGE_EVENT, refreshPrefs);
    window.addEventListener(PROFILE_CHANGE_EVENT, refreshProfiles);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(PREFS_CHANGE_EVENT, refreshPrefs);
      window.removeEventListener(PROFILE_CHANGE_EVENT, refreshProfiles);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setPreferences = useCallback((patch) => {
    setPreferencesState(writePreferences(patch));
  }, []);

  const switchProfile = useCallback((id) => {
    const current = readProfiles();
    if (!current.list.some((p) => p.id === id) || current.activeId === id) return;
    setProfilesState(writeProfiles({ ...current, activeId: id }));
    // Library hooks listen for this and reload from the new profile's storage key
    window.dispatchEvent(new Event("cineverse:library-change"));
  }, []);

  const addProfile = useCallback(({ name, color, kids = false }) => {
    const current = readProfiles();
    if (current.list.length >= 5) return null;
    const profile = {
      id: `p${Date.now().toString(36)}`,
      name: String(name || "Profile").trim().slice(0, 24) || "Profile",
      color: color || PROFILE_COLORS[current.list.length % PROFILE_COLORS.length],
      kids: Boolean(kids),
      createdAt: Date.now(),
    };
    setProfilesState(writeProfiles({ ...current, list: [...current.list, profile] }));
    return profile;
  }, []);

  const updateProfile = useCallback((id, patch) => {
    const current = readProfiles();
    const list = current.list.map((p) =>
      p.id === id
        ? {
            ...p,
            ...(typeof patch.name === "string" ? { name: patch.name.trim().slice(0, 24) || p.name } : {}),
            ...(patch.color ? { color: patch.color } : {}),
            ...(typeof patch.kids === "boolean" ? { kids: patch.kids } : {}),
          }
        : p
    );
    setProfilesState(writeProfiles({ ...current, list }));
    window.dispatchEvent(new Event("cineverse:library-change"));
  }, []);

  const removeProfile = useCallback((id) => {
    if (id === DEFAULT_PROFILE_ID) return;
    const current = readProfiles();
    const list = current.list.filter((p) => p.id !== id);
    const activeId = current.activeId === id ? DEFAULT_PROFILE_ID : current.activeId;
    try {
      window.localStorage.removeItem(getLibraryStorageKey(id));
    } catch {
      /* ignore */
    }
    setProfilesState(writeProfiles({ ...current, list, activeId }));
    window.dispatchEvent(new Event("cineverse:library-change"));
  }, []);

  const activeProfile = profiles.list.find((p) => p.id === profiles.activeId) || profiles.list[0];

  return {
    preferences,
    setPreferences,
    profiles: profiles.list,
    activeProfile,
    switchProfile,
    addProfile,
    updateProfile,
    removeProfile,
  };
}
