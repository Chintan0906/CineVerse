import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../services/apiBase";
import { useAuth } from "../../context/AuthContext";

let configPromise = null;
let scriptPromise = null;

function loadConfig() {
  if (!configPromise) {
    configPromise = apiFetch("/auth/config", { credentials: "omit" }).catch(() => ({ googleClientId: null }));
  }
  return configPromise;
}

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Google sign-in failed to load."));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * "Continue with Google". Renders nothing unless the backend has GOOGLE_CLIENT_ID set,
 * so the site keeps working with email sign-in (or no sign-in at all) until it's configured.
 */
export default function GoogleSignInButton({ onSuccess, onError, text = "continue_with" }) {
  const containerRef = useRef(null);
  const { loginWithGoogle } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const callbacksRef = useRef({ onSuccess, onError, loginWithGoogle });
  useEffect(() => {
    callbacksRef.current = { onSuccess, onError, loginWithGoogle };
  }, [onSuccess, onError, loginWithGoogle]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { googleClientId } = await loadConfig();
      if (!googleClientId || cancelled) return;
      try {
        await loadGoogleScript();
      } catch (error) {
        callbacksRef.current.onError?.(error);
        return;
      }
      if (cancelled || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try {
            const data = await callbacksRef.current.loginWithGoogle(credential);
            callbacksRef.current.onSuccess?.(data);
          } catch (error) {
            callbacksRef.current.onError?.(error);
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: "filled_black",
        size: "large",
        shape: "pill",
        text,
        width: Math.min(360, containerRef.current.offsetWidth || 320),
      });
      setEnabled(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <div className="cv-google-signin" style={{ display: enabled ? "flex" : "none", justifyContent: "center", width: "100%" }}>
      <div ref={containerRef} style={{ width: "100%", maxWidth: 360, display: "flex", justifyContent: "center" }} />
    </div>
  );
}
