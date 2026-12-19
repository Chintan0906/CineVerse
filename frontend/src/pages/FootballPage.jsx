import { useState } from "react";

import SportsHubPage from "../components/sports/SportsHubPage";
import { FOOTBALL_LEAGUES, getFootballStreams } from "../data/sportsStreams";

const OFFICIAL_LINKS = [
  { label: "Watch on DAZN", url: "https://www.dazn.com" },
  { label: "Premier League Official", url: "https://www.premierleague.com" },
  { label: "FIFA on YouTube", url: "https://www.youtube.com/@FIFA" },
];

function FootballPage() {
  const [leagueId, setLeagueId] = useState(FOOTBALL_LEAGUES[0].id);
  const league = FOOTBALL_LEAGUES.find((entry) => entry.id === leagueId) || FOOTBALL_LEAGUES[0];

  return (
    <SportsHubPage
      sportName="Football"
      badge="FB"
      accent="#16A34A"
      tagline={`Live ${league.name} streams from third-party servers`}
      infoTitle={`${league.name} Live Streams`}
      infoText={`Watch live ${league.name} football with numbered third-party streaming servers. Select a league above, then pick a server for this league — if one is unavailable or blocked in your region, switch to the next server.`}
      infoPoints={FOOTBALL_LEAGUES.map((entry) => entry.name)}
      streams={getFootballStreams(leagueId)}
      streamContextLabel={league.name}
      topSection={
        <div className="f1-filter-pills" role="tablist" aria-label="Select football league">
          {FOOTBALL_LEAGUES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={entry.id === leagueId}
              className={`f1-filter-pill ${entry.id === leagueId ? "is-active" : ""}`}
              onClick={() => setLeagueId(entry.id)}
            >
              {entry.name}
            </button>
          ))}
        </div>
      }
      officialLinks={OFFICIAL_LINKS}
    />
  );
}

export default FootballPage;
