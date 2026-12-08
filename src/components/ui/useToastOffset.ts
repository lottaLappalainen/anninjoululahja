"use client";

import { useEffect, type RefObject } from "react";

/**
 * Keeps toasts above a bar fixed to the bottom of the screen (like the editor's
 * Tallenna/Peruuta bar), so an error toast and its "Yritä uudelleen" button never
 * end up hidden under the bar. Sets the --toast-offset CSS variable while mounted.
 */
export function useToastOffset(bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () =>
      root.style.setProperty("--toast-offset", `${el.offsetHeight}px`);
    update();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty("--toast-offset");
    };
  }, [bar]);
}
