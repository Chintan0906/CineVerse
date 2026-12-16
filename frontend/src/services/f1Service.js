const OPENF1_BASE = "https://api.openf1.org/v1";
const SESSION_CACHE_TTL_MS = 10 * 60 * 1000;
const WEATHER_CACHE_TTL_MS = 60 * 1000;

const memoryCache = new Map();
const inFlightRequests = new Map();
let requestQueue = Promise.resolve();

function scheduleOpenF1Request(fn) {
  const run = requestQueue.then(async () => {
    const result = await fn();
    await new Promise((resolve) => setTimeout(resolve, 380));
    return result;
  });
  requestQueue = run.catch(() => {});
  return run;
}

const CIRCUIT_ICONS = {
  sakhir: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Bahrain%20carbon.png.transform/2col/image.png",
  jeddah: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Saudi%20Arabia%20carbon.png.transform/2col/image.png",
  melbourne: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Australia%20carbon.png.transform/2col/image.png",
  suzuka: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Japan%20carbon.png.transform/2col/image.png",
  shanghai: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/China%20carbon.png.transform/2col/image.png",
  miami: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Miami%20carbon.png.transform/2col/image.png",
  imola: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Emilia%20Romagna%20carbon.png.transform/2col/image.png",
  monaco: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Monaco%20carbon.png.transform/2col/image.png",
  montreal: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Canada%20carbon.png.transform/2col/image.png",
  barcelona: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Spain%20carbon.png.transform/2col/image.png",
  catalunya: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Spain%20carbon.png.transform/2col/image.png",
  spielberg: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Austria%20carbon.png.transform/2col/image.png",
  silverstone: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Great%20Britain%20carbon.png.transform/2col/image.png",
  spa: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Belgium%20carbon.png.transform/2col/image.png",
  hungaroring: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Hungary%20carbon.png.transform/2col/image.png",
  zandvoort: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Netherlands%20carbon.png.transform/2col/image.png",
  monza: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Italy%20carbon.png.transform/2col/image.png",
  baku: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Azerbaijan%20carbon.png.transform/2col/image.png",
  singapore: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Singapore%20carbon.png.transform/2col/image.png",
  austin: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/USA%20carbon.png.transform/2col/image.png",
  mexico: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Mexico%20carbon.png.transform/2col/image.png",
  interlagos: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Brazil%20carbon.png.transform/2col/image.png",
  "las vegas": "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Las%20Vegas%20carbon.png.transform/2col/image.png",
  lusail: "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Qatar%20carbon.png.transform/2col/image.png",
  "yas marina": "https://media.formula1.com/image/upload/f_auto/q_auto/v1677244985/content/dam/fom-website/2018-redesign-assets/Track%20icons%204x3/Abu%20Dhabi%20carbon.png.transform/2col/image.png",
};

function readStorageCache(key, ttlMs) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.ts > ttlMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeStorageCache(key, data) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota issues.
  }
}

async function fetchOpenF1Json(path, ttlMs) {
  const url = `${OPENF1_BASE}${path}`;
  const mem = memoryCache.get(url);
  if (mem && Date.now() - mem.ts <= ttlMs) {
    return mem.data;
  }

  const storageKey = `cineverse_openf1:${path}`;
  const stored = readStorageCache(storageKey, ttlMs);
  if (stored !== null) {
    memoryCache.set(url, { ts: Date.now(), data: stored });
    return stored;
  }

  if (inFlightRequests.has(url)) {
    return inFlightRequests.get(url);
  }

  const req = scheduleOpenF1Request(async () => {
    let response = await fetch(url);
    if (response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      response = await fetch(url);
    }
    if (!response.ok) {
      throw new Error(`OpenF1 returned HTTP ${response.status}`);
    }
    const data = await response.json();
    memoryCache.set(url, { ts: Date.now(), data });
    writeStorageCache(storageKey, data);
    return data;
  });

  inFlightRequests.set(url, req);
  try {
    return await req;
  } finally {
    inFlightRequests.delete(url);
  }
}

export function getCircuitIconUrl(session) {
  if (!session) return null;
  const candidates = [
    session.circuit_short_name,
    session.location,
    session.country_name,
  ]
    .filter(Boolean)
    .map((val) => String(val).toLowerCase());

  for (const candidate of candidates) {
    for (const [key, iconUrl] of Object.entries(CIRCUIT_ICONS)) {
      if (candidate.includes(key)) return iconUrl;
    }
  }
  return null;
}

export function getSessionStatus(session, nowMs = Date.now()) {
  if (!session?.date_start) return "SCHEDULED";
  const startMs = Date.parse(session.date_start);
  const endMs = session.date_end ? Date.parse(session.date_end) : startMs + 2 * 60 * 60 * 1000;
  if (Number.isNaN(startMs)) return "SCHEDULED";
  if (nowMs >= startMs && nowMs <= endMs) return "LIVE";
  if (nowMs < startMs) return "UPCOMING";
  return "FINISHED";
}

export function normalizeF1Session(raw) {
  if (!raw) return null;
  const gpLabel = raw.meeting_name || (raw.country_name ? `${raw.country_name} Grand Prix` : raw.location || "Formula 1 Session");
  return {
    sessionKey: raw.session_key,
    meetingKey: raw.meeting_key,
    sessionName: raw.session_name || "Session",
    sessionType: raw.session_type || "Session",
    grandPrix: gpLabel,
    circuit: raw.circuit_short_name || raw.location || "Circuit",
    location: raw.location || raw.country_name || "",
    country: raw.country_name || "",
    countryCode: raw.country_code || "",
    year: raw.year || null,
    dateStart: raw.date_start || null,
    dateEnd: raw.date_end || null,
    status: getSessionStatus(raw),
    circuitIcon: getCircuitIconUrl(raw),
  };
}

export async function getLatestF1Session() {
  const rows = await fetchOpenF1Json("/sessions?session_key=latest", WEATHER_CACHE_TTL_MS);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return normalizeF1Session(rows[rows.length - 1]);
}

export async function getF1SeasonSessions(year = new Date().getFullYear()) {
  const rows = await fetchOpenF1Json(`/sessions?year=${encodeURIComponent(year)}`, SESSION_CACHE_TTL_MS);
  if (!Array.isArray(rows)) return [];
  return rows
    .map(normalizeF1Session)
    .filter(Boolean)
    .sort((a, b) => Date.parse(a.dateStart || 0) - Date.parse(b.dateStart || 0));
}

export async function getF1SessionWeather(sessionKey = "latest") {
  const key = sessionKey ?? "latest";
  const rows = await fetchOpenF1Json(`/weather?session_key=${encodeURIComponent(key)}`, WEATHER_CACHE_TTL_MS);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const latest = rows[rows.length - 1];
  const rainfall = typeof latest.rainfall === "number" ? latest.rainfall : null;
  return {
    airTemp: typeof latest.air_temperature === "number" ? latest.air_temperature.toFixed(1) : "--",
    trackTemp: typeof latest.track_temperature === "number" ? latest.track_temperature.toFixed(1) : "--",
    humidity: typeof latest.humidity === "number" ? Math.round(latest.humidity) : "--",
    windSpeed: typeof latest.wind_speed === "number" ? latest.wind_speed.toFixed(1) : "--",
    surface: rainfall === null ? "UNKNOWN" : rainfall > 0 ? "WET" : "DRY",
    recordedAt: latest.date || null,
  };
}
