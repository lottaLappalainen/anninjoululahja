"use client";

import { useEffect } from "react";

export const CALM_ATTR = "data-ocean-calm";
export const PAUSED_ATTR = "data-ocean-paused";

/** Waves run at this share of their normal speed in calm mode. */
export const CALM_WAVE_RATE = 0.35;

/** Sets the wave speed without restarting the loop, so the waves never jump. */
function setWaveRate(rate: number) {
  document
    .querySelectorAll<HTMLElement>("[data-ocean-wave]")
    .forEach((wave) => {
      wave.getAnimations?.().forEach((animation) => {
        animation.updatePlaybackRate(rate);
      });
    });
}

/**
 * Browser-side helper for the ocean:
 * - pauses every animation while the page is hidden (saves battery),
 * - slows the waves smoothly when a page switches on calm mode.
 */
export function OceanController() {
  useEffect(() => {
    const root = document.documentElement;

    const syncPaused = () => {
      root.toggleAttribute(PAUSED_ATTR, document.visibilityState === "hidden");
    };
    const syncCalm = () => {
      setWaveRate(root.hasAttribute(CALM_ATTR) ? CALM_WAVE_RATE : 1);
    };

    syncPaused();
    syncCalm();
    document.addEventListener("visibilitychange", syncPaused);
    const calmObserver = new MutationObserver(syncCalm);
    calmObserver.observe(root, {
      attributes: true,
      attributeFilter: [CALM_ATTR],
    });

    return () => {
      document.removeEventListener("visibilitychange", syncPaused);
      calmObserver.disconnect();
      root.removeAttribute(PAUSED_ATTR);
    };
  }, []);

  return null;
}
