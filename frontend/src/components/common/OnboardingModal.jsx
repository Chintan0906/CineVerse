import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { usePreferences } from "../../hooks/usePreferences";
import { LanguagePicker, RegionPicker, ServicePicker } from "./PreferencePickers";

const SKIP_PATHS = ["/login", "/register", "/shared", "/party"];

/**
 * One-time, skippable setup: country, languages and services.
 * Works without an account; answers drive "Where to watch", filters and recommendations.
 */
export default function OnboardingModal() {
  const { preferences, setPreferences } = usePreferences();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(() => ({
    region: preferences.region,
    languages: preferences.languages,
    services: preferences.services,
  }));

  const blockedPath = SKIP_PATHS.some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    if (preferences.onboarded || blockedPath) return undefined;
    // Wait for the home splash screen to finish
    const timer = window.setTimeout(() => setVisible(true), 3200);
    return () => window.clearTimeout(timer);
  }, [preferences.onboarded, blockedPath]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") {
        setPreferences({ onboarded: true });
        setVisible(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, setPreferences]);

  if (!visible || preferences.onboarded) return null;

  const close = (save) => {
    setPreferences(save ? { ...draft, onboarded: true } : { onboarded: true });
    setVisible(false);
  };

  return (
    <div className="cvf-modal-backdrop" role="presentation" onClick={(e) => e.target === e.currentTarget && close(false)}>
      <div className="cvf-modal" role="dialog" aria-modal="true" aria-labelledby="cvf-onboarding-title">
        <div className="cvf-header" style={{ marginBottom: 18, alignItems: "flex-start" }}>
          <div>
            <span className="cvf-eyebrow">Quick setup · 20 seconds</span>
            <h2 id="cvf-onboarding-title" className="cvf-title" style={{ fontSize: 26 }}>
              Make CineVerse yours
            </h2>
            <p className="cvf-sub">
              No account needed. We use this to show where titles are streaming and to tune picks. Change it any time in
              Settings.
            </p>
          </div>
          <button type="button" className="cvf-btn cvf-btn-icon cvf-btn-ghost" onClick={() => close(false)} aria-label="Skip setup">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "grid", gap: 20 }}>
          <RegionPicker value={draft.region} onChange={(region) => setDraft((d) => ({ ...d, region }))} />
          <div className="cvf-label">
            Languages you watch in
            <LanguagePicker value={draft.languages} onChange={(languages) => setDraft((d) => ({ ...d, languages }))} />
          </div>
          <div className="cvf-label">
            Services you subscribe to
            <ServicePicker value={draft.services} onChange={(services) => setDraft((d) => ({ ...d, services }))} />
          </div>
        </div>

        <div className="cvf-row" style={{ justifyContent: "flex-end", marginTop: 24 }}>
          <button type="button" className="cvf-btn cvf-btn-ghost" onClick={() => close(false)}>
            Skip for now
          </button>
          <button type="button" className="cvf-btn cvf-btn-primary" onClick={() => close(true)}>
            Save preferences
          </button>
        </div>
      </div>
    </div>
  );
}
