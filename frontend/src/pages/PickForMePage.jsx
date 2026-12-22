import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ExternalLink, ListPlus, RotateCcw, Shuffle, Sparkles, Star, ThumbsDown } from "lucide-react";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import { openListPicker } from "../components/common/WatchlistPickerModal";
import { useLibrary } from "../hooks/useLibrary";
import { applyDiscoverSafety, LANGUAGE_OPTIONS, usePreferences } from "../hooks/usePreferences";
import { tmdbGet, tmdbImage } from "../services/tmdbClient";
import { buildExclusionSet, detailsPath, formatRuntime, shuffle, toCard } from "../components/discovery/discoveryUtils";
import "../styles/feature-discovery.css";

const MOODS = [
  { id: "laugh", label: "Laugh", emoji: "😂", movie: "35", tv: "35", phrase: "you wanted to laugh" },
  { id: "thrill", label: "Thrill", emoji: "🔪", movie: "53|80", tv: "80|9648", phrase: "you wanted edge-of-your-seat tension" },
  { id: "feelgood", label: "Feel-good", emoji: "🌤️", movie: "10749|10751|10402", tv: "35|10751", phrase: "you wanted something feel-good" },
  { id: "mind", label: "Mind-bending", emoji: "🌀", movie: "878|9648", tv: "10765|9648", phrase: "you wanted your mind bent" },
  { id: "scared", label: "Scared", emoji: "👻", movie: "27", tv: "9648|10765", phrase: "you wanted a scare" },
  { id: "cry", label: "Cry", emoji: "😢", movie: "18", tv: "18", phrase: "you were up for a good cry" },
  { id: "action", label: "Action", emoji: "💥", movie: "28|12", tv: "10759", phrase: "you wanted big action" },
];

const TIMES = [
  { id: "short", label: "Under 90 min", hint: "A quick movie", mediaType: "movie", runtimeLte: 90, phrase: "it fits in under 90 minutes" },
  { id: "two", label: "~2 hours", hint: "A proper movie night", mediaType: "movie", runtimeLte: 135, phrase: "it runs about two hours or less" },
  { id: "binge", label: "Binge a series", hint: "Settle in for episodes", mediaType: "tv", phrase: "you're ready to binge a series" },
];

const AUDIENCES = [
  { id: "solo", label: "Just me", emoji: "🙋", phrase: "solo viewing" },
  { id: "partner", label: "Partner", emoji: "💑", phrase: "watching with your partner" },
  { id: "friends", label: "Friends", emoji: "🍿", phrase: "a night with friends" },
  { id: "family", label: "Family with kids", emoji: "👨‍👩‍👧", phrase: "family-safe for the kids" },
];

const STEPS = [
  { key: "mood", title: "What are you in the mood for?", options: MOODS },
  { key: "time", title: "How much time do you have?", options: TIMES },
  { key: "audience", title: "Who's watching?", options: AUDIENCES },
];

const PAGE_POOL = [1, 2, 3, 4, 5];

function pickPages(tried) {
  const fresh = PAGE_POOL.filter((p) => !tried.has(p));
  return shuffle(fresh).slice(0, 2);
}

function buildParams(answers, { withLanguages, languages, relaxGenres }) {
  const mood = MOODS.find((m) => m.id === answers.mood);
  const time = TIMES.find((t) => t.id === answers.time);
  const isTv = time.mediaType === "tv";
  const family = answers.audience === "family";
  const moodGenres = isTv ? mood.tv : mood.movie;
  const params = {
    sort_by: "popularity.desc",
    "vote_average.gte": 6.5,
    "vote_count.gte": isTv ? 80 : 200,
  };
  if (family) {
    // Family/animation is required; the mood's first genre narrows it unless we had to relax.
    const primary = moodGenres.split("|")[0];
    params.with_genres = relaxGenres ? "10751|16" : `${primary},10751`;
    if (isTv) params.without_genres = "27,80,10768";
    else {
      params.certification_country = "US";
      params["certification.lte"] = "PG";
    }
  } else {
    params.with_genres = moodGenres;
  }
  if (!isTv && time.runtimeLte) {
    params["with_runtime.lte"] = time.runtimeLte;
    params["with_runtime.gte"] = 60;
  }
  if (withLanguages && languages.length) params.with_original_language = languages.join("|");
  return { params: applyDiscoverSafety(params, time.mediaType), isTv };
}

function buildWhy(answers, movie, languages) {
  const mood = MOODS.find((m) => m.id === answers.mood);
  const time = TIMES.find((t) => t.id === answers.time);
  const audience = AUDIENCES.find((a) => a.id === answers.audience);
  const parts = [mood.phrase, time.phrase, audience.phrase];
  let line = `Because ${parts[0]}, ${parts[1]}, and it suits ${parts[2]}.`;
  if (movie.voteAverage) line += ` Rated ${movie.voteAverage.toFixed(1)} by ${movie.voteCount.toLocaleString()} viewers on TMDB.`;
  if (languages.includes(movie.originalLanguage)) {
    const name = LANGUAGE_OPTIONS.find((l) => l.code === movie.originalLanguage)?.label;
    if (name) line += ` It's in ${name}, one of your languages.`;
  }
  return line;
}

export default function PickForMePage() {
  const navigate = useNavigate();
  const library = useLibrary();
  const { skipTitle } = library;
  const { preferences } = usePreferences();
  const languages = useMemo(() => preferences.languages || [], [preferences.languages]);

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({ mood: null, time: null, audience: null });
  const [status, setStatus] = useState("idle"); // idle | loading | ready | empty | error
  const [error, setError] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [index, setIndex] = useState(0);
  const [details, setDetails] = useState({});

  const libraryRef = useRef(library);
  useEffect(() => {
    libraryRef.current = library;
  });
  const shownRef = useRef(new Set());
  const triedPagesRef = useRef(new Set());
  const requestRef = useRef(0);

  const fetchCandidates = useCallback(
    async (finalAnswers) => {
      const requestId = ++requestRef.current;
      setStatus("loading");
      setError("");
      try {
        const exclude = buildExclusionSet(libraryRef.current);
        for (const id of shownRef.current) exclude.add(id);

        const attempts = [];
        if (languages.length) attempts.push({ withLanguages: true, relaxGenres: false });
        attempts.push({ withLanguages: false, relaxGenres: false });
        if (finalAnswers.audience === "family") attempts.push({ withLanguages: false, relaxGenres: true });

        let found = [];
        for (const attempt of attempts) {
          if (triedPagesRef.current.size >= PAGE_POOL.length) triedPagesRef.current = new Set();
          const pages = pickPages(triedPagesRef.current);
          pages.forEach((p) => triedPagesRef.current.add(p));
          const { params, isTv } = buildParams(finalAnswers, { ...attempt, languages });
          const path = isTv ? "discover/tv" : "discover/movie";
          let responses = await Promise.all(pages.map((page) => tmdbGet(path, { ...params, page }).catch(() => null)));
          if (requestId !== requestRef.current) return;
          if (responses.every((r) => r === null)) throw new Error("Couldn't reach TMDB.");
          // Small result sets have fewer than 5 pages; fall back to page 1.
          const totalPages = Math.max(...responses.map((r) => Number(r?.total_pages) || 0));
          if (totalPages > 0 && responses.every((r) => !r?.results?.length) && !pages.includes(1)) {
            responses = [await tmdbGet(path, { ...params, page: 1 }).catch(() => null)];
            if (requestId !== requestRef.current) return;
          }
          const seen = new Set();
          found = responses
            .flatMap((r) => r?.results || [])
            .filter((raw) => {
              const id = String(raw.id);
              if (seen.has(id) || exclude.has(id) || !raw.poster_path) return false;
              seen.add(id);
              return true;
            })
            .map((raw) => toCard(raw, isTv))
            .filter(Boolean)
            // Confidence: rating weighted by how many people voted.
            .sort((a, b) => b.voteAverage * Math.log10(b.voteCount + 10) - a.voteAverage * Math.log10(a.voteCount + 10));
          if (found.length) break;
        }
        if (requestId !== requestRef.current) return;
        setCandidates(found);
        setIndex(0);
        setStatus(found.length ? "ready" : "empty");
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(err?.message || "Something went wrong.");
        setStatus("error");
      }
    },
    [languages]
  );

  const current = status === "ready" ? candidates[index] : null;

  // Runtime / seasons only come from the details endpoint.
  useEffect(() => {
    if (!current || details[current.id]) return;
    let cancelled = false;
    tmdbGet(`${current.mediaType === "tv" ? "tv" : "movie"}/${current.id}`)
      .then((data) => {
        if (cancelled) return;
        setDetails((prev) => ({
          ...prev,
          [current.id]: {
            runtime: data.runtime || data.episode_run_time?.[0] || 0,
            seasons: data.number_of_seasons || 0,
            tagline: data.tagline || "",
          },
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [current, details]);

  useEffect(() => {
    if (current) shownRef.current.add(current.id);
  }, [current]);

  const choose = (key, value) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    if (step < STEPS.length - 1) setStep(step + 1);
    else {
      setStep(STEPS.length);
      fetchCandidates(next);
    }
  };

  const goBack = () => {
    requestRef.current++;
    setStatus("idle");
    setStep((s) => Math.max(0, Math.min(s, STEPS.length) - 1));
  };

  const startOver = () => {
    requestRef.current++;
    shownRef.current = new Set();
    triedPagesRef.current = new Set();
    setAnswers({ mood: null, time: null, audience: null });
    setCandidates([]);
    setStatus("idle");
    setStep(0);
  };

  const nextCandidate = () => {
    if (index + 1 < candidates.length) setIndex(index + 1);
    else fetchCandidates(answers);
  };

  const notForMe = () => {
    if (current) skipTitle(current);
    nextCandidate();
  };

  const inQuiz = step < STEPS.length;
  const activeStep = STEPS[Math.min(step, STEPS.length - 1)];
  const info = current ? details[current.id] : null;
  const runtimeLabel = current
    ? current.mediaType === "tv"
      ? [info?.seasons ? `${info.seasons} season${info.seasons > 1 ? "s" : ""}` : "", info?.runtime ? `${info.runtime}m episodes` : ""]
          .filter(Boolean)
          .join(" · ")
      : formatRuntime(info?.runtime)
    : "";

  return (
    <div className="cvf-page">
      <Navbar />
      <main className="cvf-container cvd-pick">
        <header className="cvf-header">
          <div>
            <span className="cvf-eyebrow">
              <Sparkles size={14} aria-hidden="true" /> Pick for me
            </span>
            <h1 className="cvf-title">Three questions, one great pick</h1>
            <p className="cvf-sub">Tell us your mood, your time and your company. We'll pick one title we're confident about.</p>
          </div>
        </header>

        {inQuiz ? (
          <section className="cvf-card cvd-quiz" aria-labelledby="cvd-quiz-title">
            <div className="cvd-quiz-top">
              <button type="button" className="cvf-btn cvf-btn-ghost cvf-btn-sm" onClick={goBack} disabled={step === 0}>
                <ChevronLeft size={16} aria-hidden="true" /> Back
              </button>
              <div className="cvd-dots" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={`Question ${step + 1} of ${STEPS.length}`}>
                {STEPS.map((s, i) => (
                  <span key={s.key} className={`cvd-dot${i === step ? " active" : ""}${i < step ? " done" : ""}`} />
                ))}
              </div>
              <span className="cvd-step-count">
                {step + 1} / {STEPS.length}
              </span>
            </div>
            <h2 id="cvd-quiz-title" className="cvd-quiz-title">
              {activeStep.title}
            </h2>
            <div className={`cvd-options${activeStep.key === "time" ? " cvd-options-wide" : ""}`} key={activeStep.key}>
              {activeStep.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="cvd-option"
                  aria-pressed={answers[activeStep.key] === option.id}
                  onClick={() => choose(activeStep.key, option.id)}
                >
                  {option.emoji && (
                    <span className="cvd-option-emoji" aria-hidden="true">
                      {option.emoji}
                    </span>
                  )}
                  <span className="cvd-option-label">{option.label}</span>
                  {option.hint && <span className="cvd-option-hint">{option.hint}</span>}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <section aria-live="polite">
            {status === "loading" && (
              <div className="cvd-pick-card" aria-busy="true">
                <div className="cvf-skeleton cvd-pick-skeleton" />
                <p className="cvf-sub">Finding your pick…</p>
              </div>
            )}

            {status === "error" && (
              <div className="cvf-empty">
                <p>We couldn't load a pick right now. {error}</p>
                <div className="cvf-row cvd-center">
                  <button type="button" className="cvf-btn cvf-btn-primary" onClick={() => fetchCandidates(answers)}>
                    Try again
                  </button>
                  <button type="button" className="cvf-btn" onClick={startOver}>
                    Start over
                  </button>
                </div>
              </div>
            )}

            {status === "empty" && (
              <div className="cvf-empty">
                <p>Nothing new matches those answers. You may have already seen or skipped the best ones.</p>
                <div className="cvf-row cvd-center">
                  <button type="button" className="cvf-btn" onClick={goBack}>
                    <ChevronLeft size={16} aria-hidden="true" /> Change answer
                  </button>
                  <button type="button" className="cvf-btn cvf-btn-primary" onClick={startOver}>
                    <RotateCcw size={16} aria-hidden="true" /> Start over
                  </button>
                </div>
              </div>
            )}

            {current && (
              <article className="cvd-pick-card" key={current.id}>
                <div className="cvd-pick-backdrop" aria-hidden="true">
                  {current.backdropPath && <img src={tmdbImage(current.backdropPath, "w1280")} alt="" />}
                </div>
                <div className="cvd-pick-body">
                  <img className="cvd-pick-poster" src={tmdbImage(current.posterPath, "w342")} alt={`${current.title} poster`} />
                  <div className="cvd-pick-info">
                    <span className="cvf-eyebrow">Your pick</span>
                    <h2 className="cvd-pick-title">{current.title}</h2>
                    <div className="cvd-meta">
                      {current.year && <span>{current.year}</span>}
                      {current.rating && (
                        <span className="cvd-rating">
                          <Star size={14} aria-hidden="true" /> {current.rating}
                        </span>
                      )}
                      {runtimeLabel && <span>{runtimeLabel}</span>}
                      {current.mediaType === "tv" && <span className="cvf-badge">Series</span>}
                      {current.genres.slice(0, 3).map((g) => (
                        <span key={g} className="cvf-badge">
                          {g}
                        </span>
                      ))}
                    </div>
                    {info?.tagline && <p className="cvd-tagline">“{info.tagline}”</p>}
                    <p className="cvd-overview">{current.overview || current.description}</p>
                    <p className="cvd-why">
                      <strong>Why this pick:</strong> {buildWhy(answers, current, languages)}
                    </p>
                    <div className="cvf-row">
                      <button type="button" className="cvf-btn cvf-btn-primary" onClick={() => navigate(detailsPath(current))}>
                        <ExternalLink size={16} aria-hidden="true" /> Open details
                      </button>
                      <button type="button" className="cvf-btn" onClick={() => openListPicker(current)}>
                        <ListPlus size={16} aria-hidden="true" /> Save to list
                      </button>
                      <button type="button" className="cvf-btn" onClick={nextCandidate}>
                        <Shuffle size={16} aria-hidden="true" /> Another one
                      </button>
                      <button type="button" className="cvf-btn" onClick={notForMe}>
                        <ThumbsDown size={16} aria-hidden="true" /> Not for me
                      </button>
                      <button type="button" className="cvf-btn cvf-btn-ghost" onClick={startOver}>
                        <RotateCcw size={16} aria-hidden="true" /> Start over
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            )}
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
