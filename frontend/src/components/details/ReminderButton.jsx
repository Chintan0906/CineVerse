import { Bell, BellRing } from "lucide-react";
import { useLibrary } from "../../hooks/useLibrary";
import { useToast } from "../../context/ToastContext";
import { requestNotificationPermission, todayIso } from "../../utils/reminders";
import { useTmdbRaw } from "./useDetailsData";
import "../../styles/feature-details.css";

function formatDate(iso) {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Work out what (if anything) can be reminded about from raw TMDB details. */
function getUpcoming(raw, type, today) {
  if (!raw) return null;
  if (type === "tv") {
    const next = raw.next_episode_to_air;
    if (next?.air_date && next.air_date >= today) {
      return {
        kind: "episode",
        date: next.air_date.slice(0, 10),
        season: next.season_number,
        episode: next.episode_number,
        episodeName: next.name || "",
      };
    }
    if (raw.first_air_date && raw.first_air_date > today) {
      return { kind: "release", date: raw.first_air_date.slice(0, 10) };
    }
    return null;
  }
  if (raw.release_date && raw.release_date > today) {
    return { kind: "release", date: raw.release_date.slice(0, 10) };
  }
  return null;
}

/**
 * "Notify me" toggle for an upcoming movie release, series premiere or next episode.
 * Renders nothing when there's nothing upcoming.
 */
export default function ReminderButton({ movie, type, id, className = "btn-secondary" }) {
  const { toggleReminder, hasReminder } = useLibrary();
  const { showToast } = useToast();
  const { data: raw } = useTmdbRaw(type, id);
  const upcoming = getUpcoming(raw, type, todayIso());
  if (!upcoming || !movie) return null;

  const isOn = hasReminder(id, upcoming.kind, upcoming.date);
  const what =
    upcoming.kind === "episode"
      ? `S${upcoming.season}:E${upcoming.episode}`
      : type === "tv"
      ? "the premiere"
      : "the release";

  const handleClick = async () => {
    const added = toggleReminder({
      id,
      mediaType: type,
      title: movie.title,
      poster: movie.poster || "",
      date: upcoming.date,
      kind: upcoming.kind,
      season: upcoming.season,
      episode: upcoming.episode,
      episodeName: upcoming.episodeName,
    });
    if (!added) {
      showToast(`Reminder removed for "${movie.title}"`, { type: "info" });
      return;
    }
    const permission = await requestNotificationPermission();
    if (permission === "granted") {
      showToast(`We'll notify you on ${formatDate(upcoming.date)} for ${what}`, { type: "success" });
    } else {
      showToast("We'll remind you here when you open CineVerse", { type: "info" });
    }
  };

  return (
    <button
      type="button"
      className={`${className} cvfd-reminder-btn${isOn ? " is-on" : ""}`}
      onClick={handleClick}
      aria-pressed={isOn}
      title={`${isOn ? "Reminder set" : "Notify me"} · ${what} on ${formatDate(upcoming.date)}`}
    >
      {isOn ? <BellRing size={16} aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}
      <span>
        {isOn ? "Reminder set" : "Notify me"}
        <span className="cvfd-reminder-date"> · {formatDate(upcoming.date)}</span>
      </span>
    </button>
  );
}
