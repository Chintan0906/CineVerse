import SportsHubPage from "../components/sports/SportsHubPage";
import { getSportStreams } from "../data/sportsStreams";

const OFFICIAL_LINKS = [
  { label: "Watch on DAZN", url: "https://www.dazn.com" },
  { label: "Premier League Official", url: "https://www.premierleague.com" },
  { label: "FIFA on YouTube", url: "https://www.youtube.com/@FIFA" },
];

function FootballPage() {
  return (
    <SportsHubPage
      sportName="Football"
      badge="FB"
      accent="#16A34A"
      tagline="Live football matches from leagues & tournaments worldwide"
      infoTitle="Football Live Streams"
      infoText="Watch live football from the Premier League, Champions League, La Liga, Serie A, Bundesliga, MLS and international tournaments. Pick a numbered server above — if one is unavailable or blocked in your region, switch to the next server."
      infoPoints={["Premier League", "Champions League", "La Liga", "Serie A", "Bundesliga", "MLS", "World Cup Qualifiers"]}
      streams={getSportStreams("football")}
      officialLinks={OFFICIAL_LINKS}
    />
  );
}

export default FootballPage;
