import SportsHubPage from "../components/sports/SportsHubPage";
import { getSportStreams } from "../data/sportsStreams";

const OFFICIAL_LINKS = [
  { label: "ATP Tour Official", url: "https://www.atptour.com" },
  { label: "WTA Official Site", url: "https://www.wtatennis.com" },
  { label: "Tennis Channel", url: "https://www.tennischannel.com" },
];

function TennisPage() {
  return (
    <SportsHubPage
      sportName="Tennis"
      badge="TN"
      accent="#0EA5E9"
      tagline="ATP, WTA & Grand Slam tennis live streams"
      infoTitle="Tennis Live Streams"
      infoText="Watch live tennis including Wimbledon, Roland Garros, the US Open, Australian Open, ATP Masters 1000 and WTA 1000 events. Pick a numbered server above — if one is unavailable or blocked in your region, switch to the next server."
      infoPoints={["Wimbledon", "Roland Garros", "US Open", "Australian Open", "ATP Masters 1000", "WTA 1000"]}
      streams={getSportStreams("tennis")}
      officialLinks={OFFICIAL_LINKS}
    />
  );
}

export default TennisPage;
