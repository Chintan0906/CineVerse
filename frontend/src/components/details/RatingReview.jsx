import { useState } from "react";
import { Star } from "lucide-react";
import { useLibrary } from "../../hooks/useLibrary";
import { useToast } from "../../context/ToastContext";
import { recordUserStreamingActivity } from "../../services/movieService";
import "../../styles/feature-details.css";

const MAX_REVIEW = 500;
const SCORE_WORDS = ["", "Didn't like it", "It was OK", "Liked it", "Really liked it", "Loved it"];

/**
 * "Your rating" block: 1-5 stars plus a short private review, stored locally.
 * Mount with key={movie.id} so the draft resets when the title changes.
 */
export default function RatingReview({ movie }) {
  const { ratings, rateTitle, setReview } = useLibrary();
  const { showToast } = useToast();
  const titleId = String(movie?.tmdbId || movie?.id || "");
  const saved = ratings?.[titleId] || null;
  const score = Number(saved?.score) || 0;
  const savedReview = saved?.review || "";
  const [draft, setDraft] = useState(savedReview);
  const [hover, setHover] = useState(0);

  if (!movie || !titleId) return null;

  const shown = hover || score;
  const dirty = draft.trim() !== savedReview.trim();

  const handleRate = (value) => {
    const nextScore = value === score ? 0 : value;
    rateTitle(movie, value); // same score again clears it
    recordUserStreamingActivity(movie, { userRating: nextScore, skipped: nextScore > 0 && nextScore <= 2 });
    showToast(
      nextScore ? `Rated "${movie.title}" ${nextScore}/5` : `Cleared your rating for "${movie.title}"`,
      { type: nextScore ? "success" : "info" }
    );
  };

  const handleSave = (event) => {
    event.preventDefault();
    setReview(movie, draft);
    showToast(draft.trim() ? "Review saved" : "Review removed", { type: draft.trim() ? "success" : "info" });
  };

  const reviewId = `cvfd-review-${titleId}`;

  return (
    <section className="cvf-card cvfd-card cvfd-rating" aria-labelledby={`${reviewId}-title`}>
      <div className="cvfd-rating-head">
        <h3 id={`${reviewId}-title`} className="cvfd-subtitle">Your rating</h3>
        <span className="cvfd-muted cvfd-rating-word" aria-live="polite">
          {shown ? SCORE_WORDS[shown] : "Tap a star to rate"}
        </span>
      </div>

      <div className="cvf-stars cvfd-stars" role="group" aria-label="Rate this title" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={value <= shown ? "on" : ""}
            aria-label={value === score ? `${value} of 5 stars (selected, press to clear)` : `${value} of 5 stars`}
            aria-pressed={value === score}
            onMouseEnter={() => setHover(value)}
            onFocus={() => setHover(value)}
            onBlur={() => setHover(0)}
            onClick={() => handleRate(value)}
          >
            <Star size={22} fill={value <= shown ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        ))}
      </div>

      <form className="cvfd-review-form" onSubmit={handleSave}>
        <label htmlFor={reviewId} className="cvf-label">
          Short review <span className="cvfd-optional">(optional, only you can see it)</span>
        </label>
        <textarea
          id={reviewId}
          className="cvf-textarea cvfd-review-input"
          maxLength={MAX_REVIEW}
          rows={3}
          value={draft}
          placeholder="What did you think?"
          aria-describedby={`${reviewId}-count`}
          onChange={(event) => setDraft(event.target.value.slice(0, MAX_REVIEW))}
        />
        <div className="cvfd-review-foot">
          <span id={`${reviewId}-count`} className="cvfd-muted cvfd-char-count">
            {draft.length}/{MAX_REVIEW}
          </span>
          <button type="submit" className="cvf-btn cvf-btn-sm cvf-btn-primary" disabled={!dirty}>
            {savedReview && !dirty ? "Saved" : "Save review"}
          </button>
        </div>
      </form>
    </section>
  );
}
