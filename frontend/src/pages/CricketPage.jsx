import SportsHubPage from "../components/sports/SportsHubPage";
import { getSportStreams } from "../data/sportsStreams";

const OFFICIAL_LINKS = [
  { label: "ICC Official Site", url: "https://www.icc-cricket.com" },
  { label: "ICC on YouTube", url: "https://www.youtube.com/@ICC" },
  { label: "Watch on Willow TV", url: "https://www.willow.tv" },
];

function CricketPage() {
  return (
    <SportsHubPage
      sportName="Cricket"
      badge="CR"
      accent="#F97316"
      tagline="Live cricket — IPL, Tests, ODIs & T20 internationals"
      infoTitle="Cricket Live Streams"
      infoText="Watch live cricket including the IPL, Test matches, ODIs, T20 internationals and domestic leagues. Pick a numbered server above — if one is unavailable or blocked in your region, switch to the next server."
      infoPoints={["IPL", "Test Matches", "ODIs", "T20 Internationals", "Big Bash", "The Ashes"]}
      streams={getSportStreams("cricket")}
      officialLinks={OFFICIAL_LINKS}
    />
  );
}

export default CricketPage;
