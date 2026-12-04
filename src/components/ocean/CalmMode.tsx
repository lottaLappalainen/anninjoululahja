"use client";

import { useLayoutEffect } from "react";
import { CALM_ATTR } from "./OceanController";

/** How many mounted pages currently ask for calm mode. */
let calmRequests = 0;

/**
 * Render this on pages where she reads or types (recipe page, editor).
 * While it is mounted and visible, the ocean turns calm: jellyfish and most bubbles
 * fade out and the waves slow down.
 *
 * Uses a layout-effect cleanup because Next.js hides pages with React Activity
 * instead of unmounting them; the cleanup runs when the page is hidden.
 */
export function CalmMode() {
  useLayoutEffect(() => {
    calmRequests += 1;
    document.documentElement.setAttribute(CALM_ATTR, "");
    return () => {
      calmRequests = Math.max(0, calmRequests - 1);
      if (calmRequests === 0) {
        document.documentElement.removeAttribute(CALM_ATTR);
      }
    };
  }, []);

  return null;
}
