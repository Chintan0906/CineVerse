import { CheckCircle2, Undo2 } from "lucide-react";
import { useLibrary } from "../../hooks/useLibrary";
import { useToast } from "../../context/ToastContext";
import { todayIso } from "../../utils/reminders";
import "../../styles/feature-details.css";

function episodeNumber(ep) {
  return Number(ep?.episodeNumber ?? ep?.episode_number ?? 0);
}

/**
 * Season watch progress + bulk "Mark season watched" / "Unmark season".
 * isEpisodeWatched(epNum) must use the same rule as the episode cards.
 */
export default function SeasonProgress({ movie, season, episodes = [], isEpisodeWatched }) {
  const { setEpisodesWatched } = useLibrary();
  const { showToast } = useToast();
  const real = episodes.filter((ep) => episodeNumber(ep) > 0);
  if (!movie || real.length === 0) return null;

  const today = todayIso();
  const aired = real.filter((ep) => !ep.airDate || String(ep.airDate).slice(0, 10) <= today);
  const watchedCount = real.filter((ep) => isEpisodeWatched(episodeNumber(ep))).length;
  const allAiredWatched = aired.length > 0 && aired.every((ep) => isEpisodeWatched(episodeNumber(ep)));
  const percent = Math.round((watchedCount / real.length) * 100);

  const toPayload = (list) =>
    list.map((ep) => ({ season: Number(season), episode: episodeNumber(ep), runtime: Number(ep.runtime) || 45 }));

  const markSeason = () => {
    setEpisodesWatched(movie, toPayload(aired), true);
    showToast(`Marked ${aired.length} episode${aired.length === 1 ? "" : "s"} of season ${season} as watched`, {
      type: "success",
    });
  };

  const unmarkSeason = () => {
    setEpisodesWatched(movie, toPayload(real), false);
    showToast(`Cleared watched episodes for season ${season}`, { type: "info" });
  };

  return (
    <div className="cvfd-season-progress">
      <div className="cvfd-season-progress-text">
        <span>
          <strong>{watchedCount}</strong> of {real.length} watched
        </span>
        {aired.length < real.length && (
          <span className="cvfd-muted"> · {real.length - aired.length} not aired yet</span>
        )}
      </div>
      <div
        className="cvf-progress cvfd-season-bar"
        role="progressbar"
        aria-label={`Season ${season} progress`}
        aria-valuemin={0}
        aria-valuemax={real.length}
        aria-valuenow={watchedCount}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="cvf-row cvfd-season-actions">
        {!allAiredWatched && aired.length > 0 && (
          <button type="button" className="cvf-btn cvf-btn-sm" onClick={markSeason}>
            <CheckCircle2 size={14} aria-hidden="true" />
            Mark season watched
          </button>
        )}
        {watchedCount > 0 && (
          <button type="button" className="cvf-btn cvf-btn-sm cvf-btn-ghost" onClick={unmarkSeason}>
            <Undo2 size={14} aria-hidden="true" />
            Unmark season
          </button>
        )}
      </div>
    </div>
  );
}
