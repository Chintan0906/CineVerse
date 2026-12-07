import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import Lenis from "lenis";

const LenisContext = createContext(null);

export function LenisProvider({ children }) {
  const { pathname } = useLocation();
  const [lenis, setLenis] = useState(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    // Only use Lenis on Auth pages (scroll-scrubbed showcase); keep native 60fps scroll on browse/player routes
    const isAuthRoute = pathname === "/login" || pathname === "/register";
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (!isAuthRoute || prefersReduced) {
      setLenis(null);
      return undefined;
    }

    const instance = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      autoRaf: true,
      prevent: (node) =>
        Boolean(
          node?.closest?.(
            ".player-overlay, .movie-modal-backdrop, .spotlight-backdrop, .cine-sidebox-list, .details-cast-rail, .episodes-grid, [data-lenis-prevent]"
          )
        ),
    });

    lenisRef.current = instance;
    setLenis(instance);

    return () => {
      instance.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, [pathname]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export function useLenis() {
  return useContext(LenisContext);
}
