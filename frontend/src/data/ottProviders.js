const TMDB_LOGO_BASE = "https://image.tmdb.org/t/p/w185";

export const OTT_PROVIDERS = [
  {
    slug: "netflix",
    name: "Netflix",
    shortName: "Netflix",
    providerId: 8,
    matchProviderIds: [8, 1796, 175],
    region: "IN",
    fallbackRegion: "US",
    logoPath: "/rK1KljqmbvO9HQa1PBFLILWah72.png",
    accent: "#E50914",
    tagline: "Originals, global series, thrillers & anime",
  },
  {
    slug: "prime-video",
    name: "Prime Video",
    shortName: "Prime",
    providerId: 119,
    matchProviderIds: [119, 9, 2100, 613, 10],
    region: "IN",
    fallbackRegion: "US",
    logoPath: "/gMZdpavHmxFNnLpMHwVxfqeux2g.png",
    accent: "#00A8E1",
    tagline: "Amazon Originals, action hits & regional cinema",
  },
  {
    slug: "disney-plus",
    name: "Disney+",
    shortName: "Disney+",
    providerId: 337,
    matchProviderIds: [337, 2336, 508],
    region: "US",
    fallbackRegion: "IN",
    logoPath: "/5eZ872CghnHFLB1j8grszbrx0dx.png",
    accent: "#3B82F6",
    tagline: "Disney, Pixar, Marvel, Star Wars & Nat Geo",
  },
  {
    slug: "jiohotstar",
    name: "JioHotstar",
    shortName: "Hotstar",
    providerId: 2336,
    matchProviderIds: [2336, 337, 122],
    region: "IN",
    fallbackRegion: "US",
    logoPath: "/ledoS6EgdjTNq8F1e6wubUQer18.png",
    accent: "#2563EB",
    tagline: "Hotstar Specials, HBO hits & Indian cinema",
  },
  {
    slug: "apple-tv",
    name: "Apple TV+",
    shortName: "Apple TV+",
    providerId: 350,
    matchProviderIds: [350, 2243],
    region: "IN",
    fallbackRegion: "US",
    logoPath: "/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png",
    accent: "#E2E8F0",
    tagline: "Cinema-grade Apple Originals in 4K HDR",
  },
  {
    slug: "max",
    name: "HBO Max",
    shortName: "Max",
    providerId: 1899,
    matchProviderIds: [1899, 1825, 384],
    region: "US",
    fallbackRegion: "US",
    logoPath: "/64fLWeSyZ1KQZhIdvTdy4QHeWty.png",
    accent: "#8B5CF6",
    tagline: "HBO series, DC Universe & Warner Bros. library",
  },
  {
    slug: "hulu",
    name: "Hulu",
    shortName: "Hulu",
    providerId: 15,
    matchProviderIds: [15],
    region: "US",
    fallbackRegion: "US",
    logoPath: "/44uAnmSqvA4yBOdbPWN8YgQHjWm.png",
    accent: "#1CE783",
    tagline: "FX originals, comedies, dramas & anime",
  },
  {
    slug: "crunchyroll",
    name: "Crunchyroll",
    shortName: "Crunchyroll",
    providerId: 283,
    matchProviderIds: [283, 1968],
    region: "IN",
    fallbackRegion: "US",
    logoPath: "/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png",
    accent: "#F47521",
    tagline: "Simulcast anime, shonen legends & anime films",
  },
];

export const OTT_CATEGORIES = [
  { id: "all", label: "All Titles" },
  { id: "movies", label: "Movies" },
  { id: "series", label: "Web Series" },
  { id: "anime", label: "Anime" },
];

export const OTT_GENRES = [
  "All",
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Family",
  "Fantasy",
  "Horror",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
];

export function getOttProviderBySlug(slug) {
  const normalized = String(slug || "").trim().toLowerCase();
  return OTT_PROVIDERS.find((p) => p.slug === normalized) || null;
}

export function getOttLogoUrl(provider) {
  if (!provider?.logoPath) return "";
  return `${TMDB_LOGO_BASE}${provider.logoPath}`;
}
