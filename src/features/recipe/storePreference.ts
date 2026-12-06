"use client";

import { useSyncExternalStore } from "react";
import type { StoreKey } from "@/lib/schema";

const KEY = "reseptit:kauppa";
const EVENT = "reseptit:kauppa";

/** Set only when saving to localStorage failed, so the switch still works for this visit. */
let unsaved: StoreKey | null = null;

function read(): StoreKey {
  if (unsaved) return unsaved;
  try {
    return localStorage.getItem(KEY) === "S" ? "S" : "K";
  } catch {
    return "K";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/**
 * The chosen store (K or S), remembered in localStorage. Every component using this
 * stays in sync. The server and the first render use K, then the saved choice applies.
 */
export function useStorePreference(): [StoreKey, (store: StoreKey) => void] {
  const store = useSyncExternalStore(subscribe, read, () => "K" as const);
  const set = (next: StoreKey) => {
    try {
      localStorage.setItem(KEY, next);
      unsaved = null;
    } catch {
      // Private mode or storage full: remembered only for this visit.
      unsaved = next;
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [store, set];
}
