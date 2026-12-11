"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Warns before leaving the form with unsaved changes: the browser's own prompt on
 * reload or closing the tab, and an in-app question when a link inside the app is tapped.
 * Returns the link waiting for an answer, and functions to leave or stay.
 */
export function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const active = useRef(dirty);
  // Custom way to leave for the pending request; null means router.push(pendingHref).
  const pendingNavigate = useRef<(() => void) | null>(null);
  const go = (href: string) => {
    const navigate = pendingNavigate.current;
    pendingNavigate.current = null;
    if (navigate) navigate();
    else router.push(href);
  };
  useEffect(() => {
    active.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!active.current) return;
      e.preventDefault();
      // Older Safari needs returnValue set.
      e.returnValue = "";
    };
    // Capture phase on document runs before Next's <Link> handler on the React root.
    const onClick = (e: MouseEvent) => {
      if (!active.current || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      pendingNavigate.current = null;
      setPendingHref(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return {
    pendingHref,
    /**
     * Ask before going to `href` (used by "Peruuta"). Goes at once when nothing changed.
     * `navigate` replaces the default `router.push(href)`, e.g. to step back in history.
     */
    request(href: string, navigate?: () => void) {
      pendingNavigate.current = navigate ?? null;
      if (active.current) setPendingHref(href);
      else go(href);
    },
    leave() {
      const href = pendingHref;
      active.current = false;
      setPendingHref(null);
      if (href) go(href);
    },
    stay() {
      pendingNavigate.current = null;
      setPendingHref(null);
    },
    /** Turns the guard off, e.g. right before navigating away after a save. */
    disable() {
      active.current = false;
    },
  };
}
