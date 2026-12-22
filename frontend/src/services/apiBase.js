const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

// Same resolution as movieService: explicit env var, else local backend in dev, else same-origin /api
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || (isLocalhost ? "http://localhost:3000/api" : "/api")
).replace(/\/+$/, "");

export async function apiFetch(path, { timeoutMs = 8000, signal, ...options } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: "include",
      ...options,
      headers: options.body ? { "Content-Type": "application/json", ...options.headers } : options.headers,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || `Request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}
