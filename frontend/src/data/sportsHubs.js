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
  {
    slug: "football",
    name: "Football",
    shortName: "Football",
    route: "/sports/football",
    accent: "#16A34A",
    tagline: "Live matches, leagues & tournaments in HD",
    badge: "FB",
  },
  {
    slug: "cricket",
    name: "Cricket",
    shortName: "Cricket",
    route: "/sports/cricket",
    accent: "#F97316",
    tagline: "Live IPL, Tests, ODIs & T20 matches",
    badge: "CR",
  },
  {
    slug: "tennis",
    name: "Tennis",
    shortName: "Tennis",
    route: "/sports/tennis",
    accent: "#0EA5E9",
    tagline: "ATP, WTA & Grand Slam live streams",
    badge: "TN",
  },
];

export function getSportHubBySlug(slug) {
  return SPORTS_HUBS.find((sport) => sport.slug === slug) || null;
}
