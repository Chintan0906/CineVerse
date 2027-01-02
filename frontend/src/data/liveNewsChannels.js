/**
 * Verified official 24/7 live YouTube news channels grouped by country/region.
 * Every `channelId` was verified directly against YouTube's official channel handle.
 */

export const NEWS_COUNTRIES = [
  { code: "IN", name: "India", flag: "IN", accent: "#f97316", tagline: "Hindi & English 24/7 Indian newsrooms" },
  { code: "US", name: "United States", flag: "US", accent: "#3b82f6", tagline: "Breaking US politics, business & world news" },
  { code: "UK", name: "United Kingdom", flag: "UK", accent: "#ef4444", tagline: "24/7 British & global correspondents" },
  { code: "DE", name: "Germany", flag: "DE", accent: "#eab308", tagline: "European & global analytical reporting" },
  { code: "FR", name: "France", flag: "FR", accent: "#2563eb", tagline: "Europe, Africa & international headlines" },
  { code: "EU", name: "Europe", flag: "EU", accent: "#0ea5e9", tagline: "Pan-European live news coverage" },
  { code: "QA", name: "Qatar / Middle East", flag: "QA", accent: "#d97706", tagline: "Middle East & Global South reporting" },
  { code: "TR", name: "Turkey", flag: "TR", accent: "#dc2626", tagline: "Eurasia & international affairs" },
  { code: "JP", name: "Japan", flag: "JP", accent: "#10b981", tagline: "Asia-Pacific & Japanese world news" },
  { code: "SG", name: "Singapore", flag: "SG", accent: "#e11d48", tagline: "Southeast Asia & financial markets" },
  { code: "AU", name: "Australia", flag: "AU", accent: "#0284c7", tagline: "Australia & Oceania breaking news" },
  { code: "CA", name: "Canada", flag: "CA", accent: "#ef4444", tagline: "Canadian national & world headlines" },
];

export const LIVE_NEWS_CHANNELS = [
  // India (IN)
  {
    id: "in-aajtak",
    name: "Aaj Tak",
    short: "AT",
    country: "IN",
    language: "Hindi",
    category: "National",
    accent: "#dc2626",
    handle: "@aajtak",
    channelId: "UCt4t-jeY85JegMlZ-E5UWtA",
    description: "24/7 breaking Hindi news, debates, and live ground reports across India.",
  },
  {
    id: "in-indiatoday",
    name: "India Today",
    short: "IT",
    country: "IN",
    language: "English",
    category: "National",
    accent: "#ef4444",
    handle: "@indiatoday",
    channelId: "UCYPvAwZP8pZhSMW8qs7cVCw",
    description: "English 24/7 news covering Indian politics, business, tech, and global stories.",
  },
  {
    id: "in-ndtv",
    name: "NDTV 24x7",
    short: "ND",
    country: "IN",
    language: "English",
    category: "National",
    accent: "#b91c1c",
    handle: "@NDTV",
    channelId: "UCZFMm1mMw0F81Z37aaEzTUA",
    description: "Round-the-clock English journalism, prime-time debates, and breaking alerts.",
  },
  {
    id: "in-ndtvindia",
    name: "NDTV India",
    short: "NI",
    country: "IN",
    language: "Hindi",
    category: "National",
    accent: "#991b1b",
    handle: "@ndtvindia",
    channelId: "UC9CYT9gSNLevX5ey2_6CK0Q",
    description: "Live Hindi news coverage, special reports, and national analysis.",
  },
  {
    id: "in-abpnews",
    name: "ABP News",
    short: "ABP",
    country: "IN",
    language: "Hindi",
    category: "National",
    accent: "#e11d48",
    handle: "@ABPNews",
    channelId: "UCRWFSbif-RFENbBrSiez1DA",
    description: "Fast Hindi news bulletins, state updates, and live election coverage.",
  },
  {
    id: "in-republic",
    name: "Republic World",
    short: "RW",
    country: "IN",
    language: "English",
    category: "National",
    accent: "#dc2626",
    handle: "@RepublicWorld",
    channelId: "UCwqusr8YDwM-3mEYTDeJHzw",
    description: "24/7 English debates, breaking developments, and investigative bulletins.",
  },
  {
    id: "in-wion",
    name: "WION",
    short: "WI",
    country: "IN",
    language: "English",
    category: "World",
    accent: "#0ea5e9",
    handle: "@WION",
    channelId: "UC_gUM8rL-Lrg6O3adPW9K1g",
    description: "World Is One News — international geopolitics and Asian perspectives.",
  },
  {
    id: "in-zeenews",
    name: "Zee News",
    short: "ZN",
    country: "IN",
    language: "Hindi",
    category: "National",
    accent: "#f97316",
    handle: "@zeenews",
    channelId: "UCIvaYmXn910QMdemBG3v1pQ",
    description: "Continuous Hindi news, prime-time shows, and breaking updates.",
  },
  {
    id: "in-indiatv",
    name: "India TV",
    short: "ITV",
    country: "IN",
    language: "Hindi",
    category: "National",
    accent: "#f59e0b",
    handle: "@IndiaTV",
    channelId: "UCttspZesZIDEwwpVIgoZtWQ",
    description: "Live Hindi television news, interviews, and national coverage.",
  },

  // United States (US)
  {
    id: "us-abc",
    name: "ABC News Live",
    short: "ABC",
    country: "US",
    language: "English",
    category: "National & World",
    accent: "#2563eb",
    handle: "@ABCNews",
    channelId: "UCBi2mrWuNuyYy4gbM6fU18Q",
    description: "24/7 streaming US breaking news, weather, and global headlines.",
  },
  {
    id: "us-nbc",
    name: "NBC News NOW",
    short: "NBC",
    country: "US",
    language: "English",
    category: "National & World",
    accent: "#0ea5e9",
    handle: "@NBCNews",
    channelId: "UCeY0bbntWzzVIaj2z3QigXg",
    description: "Live American & international coverage, politics, and daily briefings.",
  },
  {
    id: "us-cbs",
    name: "CBS News 24/7",
    short: "CBS",
    country: "US",
    language: "English",
    category: "National & World",
    accent: "#1d4ed8",
    handle: "@CBSNews",
    channelId: "UC8p1vwvWtl6T73JiExfWs1g",
    description: "Continuous US newsroom coverage and major world developments.",
  },
  {
    id: "us-bloomberg",
    name: "Bloomberg Television",
    short: "BBG",
    country: "US",
    language: "English",
    category: "Business",
    accent: "#8b5cf6",
    handle: "@markets",
    channelId: "UCIALMKvObZNtJ6AmdCLP7Lg",
    description: "Global financial markets, economy, tech, and business news live.",
  },
  {
    id: "us-cnn",
    name: "CNN",
    short: "CNN",
    country: "US",
    language: "English",
    category: "World",
    accent: "#dc2626",
    handle: "@CNN",
    channelId: "UCupvZG-5ko_eiXAupbDfxWw",
    description: "Breaking US and international news clips and live event coverage.",
  },
  {
    id: "us-fox",
    name: "Fox News",
    short: "FOX",
    country: "US",
    language: "English",
    category: "National",
    accent: "#1e40af",
    handle: "@FoxNews",
    channelId: "UCXIJgqnII2ZOINSWNOGFThA",
    description: "US political news, breaking headlines, and live commentary.",
  },

  // United Kingdom (UK)
  {
    id: "uk-sky",
    name: "Sky News",
    short: "SKY",
    country: "UK",
    language: "English",
    category: "World",
    accent: "#ef4444",
    handle: "@SkyNews",
    channelId: "UCoMdktPbSTixAyNGwb-UYkQ",
    description: "Fast-paced 24/7 UK and international breaking news broadcast.",
  },
  {
    id: "uk-bbc",
    name: "BBC News",
    short: "BBC",
    country: "UK",
    language: "English",
    category: "World",
    accent: "#b91c1c",
    handle: "@BBCNews",
    channelId: "UC16niRr50-MSBwiO3YDb3RA",
    description: "Global BBC correspondents (may vary by regional broadcast rights).",
  },

  // Germany (DE)
  {
    id: "de-dw",
    name: "DW News",
    short: "DW",
    country: "DE",
    language: "English",
    category: "World",
    accent: "#0284c7",
    handle: "@dwnews",
    channelId: "UCknLrEdhRCp1aegoMqRaCZg",
    description: "Deutsche Welle English — sharp European, science, and global news.",
  },

  // France (FR)
  {
    id: "fr-france24",
    name: "France 24 English",
    short: "F24",
    country: "FR",
    language: "English",
    category: "World",
    accent: "#2563eb",
    handle: "@France24_en",
    channelId: "UCQfwfsi5VrQ8yKZ-UWmAEFg",
    description: "24/7 international news with a French and European perspective.",
  },

  // Europe (EU)
  {
    id: "eu-euronews",
    name: "Euronews",
    short: "EN",
    country: "EU",
    language: "English",
    category: "Europe & World",
    accent: "#0ea5e9",
    handle: "@euronews",
    channelId: "UCSrZ3UV4jOidv8ppoVuvW9Q",
    description: "Pan-European headlines, EU policy, business, and global bulletins.",
  },

  // Qatar / Middle East (QA)
  {
    id: "qa-aljazeera",
    name: "Al Jazeera English",
    short: "AJE",
    country: "QA",
    language: "English",
    category: "World",
    accent: "#d97706",
    handle: "@aljazeeraenglish",
    channelId: "UCNye-wNBqNL5ZzHSJj3l8Bg",
    description: "On-the-ground global reporting, Middle East, Africa, and documentaries.",
  },

  // Turkey (TR)
  {
    id: "tr-trtworld",
    name: "TRT World",
    short: "TRT",
    country: "TR",
    language: "English",
    category: "World",
    accent: "#06b6d4",
    handle: "@TRTWorld",
    channelId: "UC7fWeaHhqgM4Ry-RMpM2YYw",
    description: "International affairs, diplomacy, and live news from Istanbul.",
  },

  // Japan (JP)
  {
    id: "jp-nhk",
    name: "NHK WORLD-JAPAN",
    short: "NHK",
    country: "JP",
    language: "English",
    category: "Asia-Pacific",
    accent: "#10b981",
    handle: "@NHKWORLDJAPAN",
    channelId: "UCSPEjw8F2nQDtmUKPFNF7_A",
    description: "Japan's public English international broadcast, tech, culture, and news.",
  },

  // Singapore (SG)
  {
    id: "sg-cna",
    name: "CNA",
    short: "CNA",
    country: "SG",
    language: "English",
    category: "Asia & Business",
    accent: "#e11d48",
    handle: "@channelnewsasia",
    channelId: "UC83jt4dlz1Gjl58fzQrrKZg",
    description: "Channel NewsAsia — Southeast Asian breaking news and market analysis.",
  },

  // Australia (AU)
  {
    id: "au-abc",
    name: "ABC News Australia",
    short: "ABC",
    country: "AU",
    language: "English",
    category: "National & World",
    accent: "#0ea5e9",
    handle: "@abcnewsaustralia",
    channelId: "UCVgO39Bk5sMo66-6o6Spn6Q",
    description: "Australian public broadcaster live news and Pacific region coverage.",
  },

  // Canada (CA)
  {
    id: "ca-cbc",
    name: "CBC News",
    short: "CBC",
    country: "CA",
    language: "English",
    category: "National & World",
    accent: "#dc2626",
    handle: "@CBCNews",
    channelId: "UCuFFtHWoLl5fauMMD5Ww2jA",
    description: "Canadian national newsroom and breaking global updates.",
  },
];

export function getChannelsByCountry(countryCode) {
  if (!countryCode || countryCode === "ALL") return LIVE_NEWS_CHANNELS;
  return LIVE_NEWS_CHANNELS.filter((ch) => ch.country === countryCode);
}

export function getNewsCountry(code) {
  return NEWS_COUNTRIES.find((c) => c.code === code) || null;
}

export function getNewsEmbedUrl(channel, resolvedVideoId = "") {
  if (resolvedVideoId && /^[a-zA-Z0-9_-]{11}$/.test(resolvedVideoId)) {
    return `https://www.youtube.com/embed/${resolvedVideoId}?autoplay=1&rel=0&modestbranding=1`;
  }
  if (!channel?.channelId) return "";
  return `https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(channel.channelId)}&autoplay=1&rel=0`;
}

export function getNewsYoutubeUrl(channel) {
  if (channel?.handle) return `https://www.youtube.com/${channel.handle}/live`;
  return `https://www.youtube.com/channel/${channel?.channelId || ""}/live`;
}
