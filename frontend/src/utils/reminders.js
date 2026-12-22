/**
 * Release and new-episode reminders.
 * Reminders fire as browser notifications while CineVerse is open (checked on load and every 30 minutes).
 * Notifications when the site is fully closed need a Web Push server with VAPID keys, which this project
 * doesn't have yet; the in-app toast covers users who blocked notifications.
 */

export function todayIso(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function notificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (notificationPermission() === "unsupported") return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

export function reminderMessage(reminder) {
  if (reminder.kind === "episode") {
    const code = reminder.season && reminder.episode ? `S${reminder.season}:E${reminder.episode}` : "A new episode";
    return {
      title: `${reminder.title} · new episode`,
      body: `${code}${reminder.episodeName ? ` "${reminder.episodeName}"` : ""} is out today.`,
    };
  }
  return {
    title: `${reminder.title} is out`,
    body: reminder.mediaType === "tv" ? "The series premieres today." : "Released today. Check where to watch it.",
  };
}

export function dueReminders(reminders = [], today = todayIso()) {
  return reminders.filter((r) => r && !r.notifiedAt && r.date && r.date <= today);
}

async function showSystemNotification(reminder) {
  const { title, body } = reminderMessage(reminder);
  const url = `/movie/${reminder.id}?type=${reminder.mediaType === "tv" ? "tv" : "movie"}`;
  const options = { body, icon: reminder.poster || "/favicon.svg", tag: reminder.key, data: { url } };
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.();
    if (registration?.showNotification) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    /* fall back to page notification */
  }
  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      window.location.assign(url);
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Fire notifications for reminders that are due. Returns the reminders that were due
 * so the caller can mark them notified and show an in-app toast as well.
 */
export async function deliverDueReminders(reminders) {
  const due = dueReminders(reminders);
  if (due.length === 0) return [];
  if (notificationPermission() === "granted") {
    for (const reminder of due.slice(0, 5)) {
      await showSystemNotification(reminder);
    }
  }
  return due;
}
