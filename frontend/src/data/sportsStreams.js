// Third-party multi-sport aggregator providers for the Football / Cricket /
// Tennis hubs, verified live via REA browser capture (Dec 2026):
//   BuffStreams  https://buffstream.watch      (ev_7c453412 redirect from buffstreams.cc,
//                                              ev_ab049cf2 /league/soccerstreams)
//   MamaHD       https://mamahd.lol            (ev_fc069cb9, ev_d0c8ed38)
//   SportSurge   https://mysportsurge.online   (ev_a23a2ec1, ev_f3563d71 /sports/soccer)
//   VIPRow       https://viprow.live           (ev_b0ad0f91, ev_be196389, X-Frame SAMEORIGIN)
//   SportLemon   https://sportlemon.net        (ev_181937dd, ev_8de6add4 /football, X-Frame DENY)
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
    base: "https://buffstream.watch",
    paths: { football: "/league/soccerstreams", cricket: "/", tennis: "/" },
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

// Football leagues with their own server lists. Providers carry these
// leagues' matches on their soccer landing pages (verified in REA captures:
// e.g. VIPRow listings mention Premier League, LaLiga, Serie A, Bundesliga,
// Ligue 1, Champions League and Europa League; SportSurge's soccer schedule
// groups matches by league). Per-league server URLs therefore point at each
// provider's verified soccer section.
export const FOOTBALL_LEAGUES = [
  { id: "premier-league", name: "Premier League", shortName: "EPL" },
  { id: "laliga", name: "LaLiga", shortName: "LaLiga" },
  { id: "serie-a", name: "Serie A", shortName: "Serie A" },
  { id: "bundesliga", name: "Bundesliga", shortName: "Bundesliga" },
  { id: "ligue-1", name: "Ligue 1", shortName: "Ligue 1" },
  { id: "ucl", name: "UEFA Champions League", shortName: "UCL" },
  { id: "uel", name: "UEFA Europa League", shortName: "UEL" },
  { id: "uecl", name: "UEFA Conference League", shortName: "UECL" },
  { id: "mls", name: "MLS", shortName: "MLS" },
  { id: "eredivisie", name: "Eredivisie", shortName: "Eredivisie" },
  { id: "primeira-liga", name: "Primeira Liga", shortName: "Primeira Liga" },
];

export function getFootballStreams(leagueId) {
  return SPORT_PROVIDERS.map((entry, index) => ({
    id: `football-${leagueId}-${entry.id}`,
    label: `Server ${index + 1}`,
    provider: entry.provider,
    url: `${entry.base}${entry.paths.football || "/"}`,
    embeddable: entry.embeddable !== false,
  }));
}
