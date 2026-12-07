"use client";

import { useEffect, useState } from "react";

/**
 * How many pixels the on-screen keyboard covers at the bottom of the layout viewport.
 * iPhone Safari doesn't shrink the page for the keyboard, so a `position: fixed; bottom: 0`
 * bar would hide behind it; lifting the bar by this amount keeps "Tallenna" visible.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const covered = window.innerHeight - (vv.height + vv.offsetTop);
        // Small differences are toolbars, not a keyboard.
        setInset(covered > 80 ? Math.round(covered) : 0);
      });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  return inset;
}
