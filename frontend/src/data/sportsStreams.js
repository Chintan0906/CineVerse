// Third-party multi-sport aggregator providers for the Football / Cricket /
// Tennis hubs, verified live via REA browser capture (Dec 2026):
//   BuffStreams  https://buffstreams.cc        (ev_866106ce)
//   MamaHD       https://mamahd.lol            (ev_fc069cb9)
//   SportSurge   https://mysportsurge.online   (ev_a23a2ec1, /sports/soccer)
//   VIPRow       https://viprow.live           (ev_b0ad0f91, X-Frame SAMEORIGIN)
//   SportLemon   https://sportlemon.net        (ev_181937dd, X-Frame DENY, /football, /tennis)
//
// Excluded after probing: StreamEast (domains seized by law enforcement),
// DaddyHD/DaddyLive (parked/unreachable), CrackStreams + TurboStreamz (dead),
// Streambreak (parked for sale), SportHub (court-booking app, not streaming).
//
// Numbering is by playability: servers that allow cross-origin iframe
// embedding come first; `embeddable: false` providers (X-Frame-Options
// DENY/SAMEORIGIN) open externally instead of showing a blank frame.
const SPORT_PROVIDERS = [
  {
    id: "buffstreams",
    provider: "BuffStreams",
    base: "https://buffstreams.cc",
    paths: { football: "/", cricket: "/", tennis: "/" },
  },
  {
    id: "mamahd",
    provider: "MamaHD",
    base: "https://mamahd.lol",
    paths: { football: "/", cricket: "/", tennis: "/" },
  },
  {
    id: "sportsurge",
    provider: "SportSurge",
    base: "https://mysportsurge.online",
    paths: { football: "/sports/soccer", cricket: "/", tennis: "/" },
  },
  {
    id: "viprow",
    provider: "VIPRow",
    base: "https://viprow.live",
    paths: { football: "/", cricket: "/", tennis: "/" },
    embeddable: false,
  },
  {
    id: "sportlemon",
    provider: "SportLemon",
    base: "https://sportlemon.net",
    paths: { football: "/football", cricket: "/", tennis: "/tennis" },
    embeddable: false,
  },
];

export function getSportStreams(sportSlug) {
  return SPORT_PROVIDERS.map((entry, index) => ({
    id: `${sportSlug}-${entry.id}`,
    label: `Server ${index + 1}`,
    provider: entry.provider,
    url: `${entry.base}${entry.paths[sportSlug] || "/"}`,
    embeddable: entry.embeddable !== false,
  }));
}
