import { Award, Clapperboard, PenLine, ShieldCheck, Ticket } from "lucide-react";
import "../../styles/feature-details.css";

/**
 * Extra rows for the "Film Details" card: critic scores, certification,
 * awards, US box office and credits. Renders nothing while loading or on error.
 * TMDB budget/revenue stay in the parent card; boxOffice here is OMDb's US gross.
 */
export default function TitleFacts({ facts, loading = false }) {
  if (loading) {
    return (
      <div className="cvfd-facts-loading" aria-hidden="true">
        <span className="cvf-skeleton cvfd-fact-skeleton" />
        <span className="cvf-skeleton cvfd-fact-skeleton short" />
      </div>
    );
  }
  if (!facts) return null;

  const scores = [
    facts.imdbRating && {
      id: "imdb",
      label: "IMDb",
      value: `${facts.imdbRating}/10`,
      sub: facts.imdbVotes ? `${facts.imdbVotes} votes` : "",
    },
    facts.rottenTomatoes && { id: "rt", label: "Rotten Tomatoes", value: facts.rottenTomatoes, sub: "Tomatometer" },
    facts.metascore && { id: "mc", label: "Metacritic", value: facts.metascore, sub: "Metascore" },
  ].filter(Boolean);

  const rows = [
    facts.rated && { id: "rated", icon: ShieldCheck, label: "Certification", value: facts.rated },
    facts.boxOffice && { id: "box", icon: Ticket, label: "Box office (US)", value: facts.boxOffice },
    facts.director && { id: "dir", icon: Clapperboard, label: "Director", value: facts.director },
    facts.writer && { id: "writer", icon: PenLine, label: "Writer", value: facts.writer },
    facts.country && { id: "country", label: "Country", value: facts.country },
    facts.language && { id: "lang", label: "Language", value: facts.language },
  ].filter(Boolean);

  return (
    <div className="cvfd-facts">
      {scores.length > 0 && (
        <ul className="cvfd-scores" aria-label="Critic and audience scores">
          {scores.map((score) => (
            <li key={score.id} className={`cvfd-score cvfd-score-${score.id}`}>
              <span className="cvfd-score-label">{score.label}</span>
              <strong className="cvfd-score-value">{score.value}</strong>
              {score.sub && <span className="cvfd-score-sub">{score.sub}</span>}
            </li>
          ))}
        </ul>
      )}

      {facts.awards && (
        <p className="cvfd-awards">
          <Award size={15} aria-hidden="true" />
          <span>{facts.awards}</span>
        </p>
      )}

      {rows.map((row) => {
        const Icon = row.icon;
        return (
          <div key={row.id} className="fact-row">
            <span className="fact-label">
              {Icon && <Icon size={13} aria-hidden="true" />}
              {row.label}
            </span>
            <span className="fact-value cvfd-fact-value">{row.value}</span>
          </div>
        );
      })}
    </div>
  );
}
