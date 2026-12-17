import { useEffect } from "react";

/**
 * Syncs hero scroll progress CSS vars onto the fixed backdrop & hero container
 * using quantized GPU opacity/transform steps, and optionally hides the fixed
 * backdrop once scrolled past the hero fold so rows below scroll at full 60fps.
 */
export function useHeroScrollBackdrop(shellRef, enabled, options = {}) {
  const {
    backdropSelector = ".hero-fixed-backdrop",
    heroSelector = ".hero-slideshow",
    hideOffscreen = true,
    baseVeil = 0,
    maxVeil = 0.62,
    distanceRatio = 0.65,
  } = options;

  useEffect(() => {
    const el = shellRef.current;
    if (!el || !enabled) return undefined;

    const backdropEl = el.querySelector(backdropSelector);
    const heroEl = heroSelector ? el.querySelector(heroSelector) : null;

    let rafId = 0;
    let lastProgress = -1;
    let lastHidden = null;

    const updateScrollVars = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      const vh = window.innerHeight || 900;
      const isPastHero = hideOffscreen && y >= vh * 0.9;

      if (hideOffscreen && isPastHero !== lastHidden) {
        lastHidden = isPastHero;
        if (backdropEl) {
          if (isPastHero) backdropEl.setAttribute("data-hidden", "true");
          else backdropEl.removeAttribute("data-hidden");
        }
      }

      if (isPastHero && lastProgress === 1) return;

      const progress = Math.min(Math.max(y / (vh * distanceRatio), 0), 1);
      const quantizedProgress = Math.round(progress * 20) / 20;
      if (quantizedProgress === lastProgress) return;
      lastProgress = quantizedProgress;

      const blurTarget = backdropEl || el;
      const heroTarget = heroEl || el;

      blurTarget.style.setProperty("--scroll-blur-opacity", quantizedProgress.toFixed(2));
      blurTarget.style.setProperty("--hero-trailer-fade", (1 - quantizedProgress * 0.92).toFixed(2));
      blurTarget.style.setProperty("--scroll-scale", (1 + quantizedProgress * 0.05).toFixed(3));
      blurTarget.style.setProperty(
        "--scroll-veil",
        (baseVeil + quantizedProgress * maxVeil).toFixed(2)
      );
      if (heroTarget) {
        heroTarget.style.setProperty("--hero-shift", `${(-quantizedProgress * 26).toFixed(1)}px`);
        heroTarget.style.setProperty("--hero-fade", (1 - quantizedProgress * 0.72).toFixed(2));
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollVars);
      }
    };

    updateScrollVars();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (hideOffscreen && backdropEl) backdropEl.removeAttribute("data-hidden");
    };
  }, [shellRef, enabled, backdropSelector, heroSelector, hideOffscreen, baseVeil, maxVeil, distanceRatio]);
}
