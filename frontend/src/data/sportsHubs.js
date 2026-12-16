export const SPORTS_HUBS = [
  {
    slug: "f1",
    name: "Formula 1",
    shortName: "F1",
    route: "/sports/f1",
    accent: "#E10600",
    tagline: "Grand Prix calendar, track weather & live timing",
    badge: "F1",
  },
];

export function getSportHubBySlug(slug) {
  return SPORTS_HUBS.find((sport) => sport.slug === slug) || null;
}
