import { createContext, useContext, useEffect, useRef, useState } from "react";
import Lenis from "lenis";

const LenisContext = createContext(null);

export function LenisProvider({ children }) {
  const [lenis, setLenis] = useState(null);
  const lenisRef = useRef(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return undefined;

    const instance = new Lenis({
      lerp: 0.11,
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.35,
      autoRaf: true,
      prevent: (node) =>
        Boolean(
          node?.closest?.(
            ".player-overlay, .movie-modal-backdrop, .spotlight-backdrop, .movie-row, .cine-sidebox-list, .details-cast-rail, .episodes-grid, [data-lenis-prevent]"
          )
        ),
    });

    // Prevent hover/mouseenter thrashing on cards flying under a stationary mouse while scrolling
    let scrollIdleTimer = 0;
    const onLenisScroll = () => {
      if (!document.documentElement.classList.contains("is-scrolling")) {
        document.documentElement.classList.add("is-scrolling");
      }
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        document.documentElement.classList.remove("is-scrolling");
      }, 110);
    };
    instance.on("scroll", onLenisScroll);

    lenisRef.current = instance;
    setLenis(instance);

    return () => {
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      document.documentElement.classList.remove("is-scrolling");
      instance.off("scroll", onLenisScroll);
      instance.destroy();
      lenisRef.current = null;
      setLenis(null);
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export function useLenis() {
  return useContext(LenisContext);
}
