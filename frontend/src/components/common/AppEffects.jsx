import { useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useCloudSync } from "../../hooks/useCloudSync";
import { useLibrary } from "../../hooks/useLibrary";
import { usePreferences } from "../../hooks/usePreferences";
import { deliverDueReminders, reminderMessage } from "../../utils/reminders";
import { startElasticTouch } from "../../utils/elasticTouch";
import OnboardingModal from "./OnboardingModal";

const REMINDER_CHECK_MS = 30 * 60 * 1000;

/** App-wide side effects: theme + motion attributes, optional cloud sync, reminder checks, onboarding. */
export default function AppEffects() {
  const { user } = useAuth();
  const { preferences } = usePreferences();
  const { reminders, markRemindersNotified } = useLibrary();
  const { showToast } = useToast();

  useCloudSync(user);

  useEffect(() => startElasticTouch(), []);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    const apply = () => {
      const theme = preferences.theme === "system" ? (media?.matches ? "light" : "dark") : preferences.theme;
      root.dataset.theme = theme === "light" ? "light" : "dark";
      root.style.colorScheme = theme === "light" ? "light" : "dark";
    };
    apply();
    media?.addEventListener?.("change", apply);
    return () => media?.removeEventListener?.("change", apply);
  }, [preferences.theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.motion === "reduce" || preferences.motion === "full") root.dataset.motion = preferences.motion;
    else delete root.dataset.motion;
  }, [preferences.motion]);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const due = await deliverDueReminders(reminders);
      if (cancelled || due.length === 0) return;
      markRemindersNotified(due.map((r) => r.key));
      const first = reminderMessage(due[0]);
      showToast(due.length === 1 ? first.title : `${first.title} and ${due.length - 1} more reminders`, {
        type: "info",
        duration: 6000,
      });
    };
    const startTimer = window.setTimeout(check, 4000);
    const interval = window.setInterval(check, REMINDER_CHECK_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearInterval(interval);
    };
  }, [reminders, markRemindersNotified, showToast]);

  return <OnboardingModal />;
}
