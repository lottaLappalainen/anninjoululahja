"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { UseFormReturn } from "react-hook-form";
import {
  draftKey,
  parseDraft,
  type Draft,
  type RecipeFormValues,
} from "@/lib/recipeForm";

const SAVE_DELAY_MS = 1500;

function readDraft(key: string): Draft | null {
  try {
    return parseDraft(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeDraft(key: string, draft: Draft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Storage full or blocked (private mode): the form still works, only without a draft.
  }
}

function buildDraft(
  form: UseFormReturn<RecipeFormValues>,
  baseUpdatedAt: string | null,
  newIdRef: RefObject<string | null>,
): Draft {
  return {
    savedAt: new Date().toISOString(),
    baseUpdatedAt,
    values: form.getValues(),
    newId: newIdRef.current,
  };
}

export function clearDraft(recipeId: string | null) {
  try {
    localStorage.removeItem(draftKey(recipeId));
  } catch {
    // Nothing to clear.
  }
}

/**
 * Keeps unsaved form values in localStorage (one draft per recipe, "uusi" for a new one)
 * so they survive a reload or the app being closed. On open, a draft that differs from
 * the recipe is offered back; nothing is saved over it until the user has answered.
 * `newIdRef` holds the new recipe's id once a save has been tried (see RecipeForm); it is kept
 * in the draft and put back when the draft is restored.
 */
export function useDraft(
  form: UseFormReturn<RecipeFormValues>,
  recipeId: string | null,
  baseUpdatedAt: string | null,
  newIdRef: RefObject<string | null>,
) {
  const key = draftKey(recipeId);
  const [offer, setOffer] = useState<Draft | null>(null);
  // False until the stored draft has been checked and, if offered, answered.
  const ready = useRef(false);

  useEffect(() => {
    const draft = readDraft(key);
    const initial = JSON.stringify(form.formState.defaultValues);
    if (draft && JSON.stringify(draft.values) !== initial) {
      // Reading localStorage can only happen in the browser, after the first render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOffer(draft);
    } else {
      if (draft) clearDraft(recipeId);
      ready.current = true;
    }
  }, [key, recipeId, form]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      timer = undefined;
      if (!ready.current) return;
      if (!form.formState.isDirty) {
        clearDraft(recipeId);
        return;
      }
      writeDraft(key, buildDraft(form, baseUpdatedAt, newIdRef));
    };
    const sub = form.watch(() => {
      clearTimeout(timer);
      timer = setTimeout(save, SAVE_DELAY_MS);
    });
    // Write at once when the page is hidden (app switched, tab closed).
    const flush = () => {
      if (timer === undefined) return;
      clearTimeout(timer);
      save();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      sub.unsubscribe();
      flush();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [form, key, recipeId, baseUpdatedAt, newIdRef]);

  return {
    offer,
    /**
     * Writes the draft now instead of after the usual pause, when there is something
     * unsaved: used as a save request goes out, so the draft holds the new recipe's id.
     */
    saveNow() {
      if (!ready.current || !form.formState.isDirty) return;
      writeDraft(key, buildDraft(form, baseUpdatedAt, newIdRef));
    },
    /** The recipe was changed after the draft was started. */
    offerIsOlder: offer !== null && offer.baseUpdatedAt !== baseUpdatedAt,
    restore() {
      if (!offer || ready.current) return;
      if (offer.newId !== null) newIdRef.current = offer.newId;
      form.reset(offer.values, { keepDefaultValues: true });
      setOffer(null);
      ready.current = true;
    },
    /** Called when the question closes; does nothing if the draft was just restored. */
    discard() {
      if (ready.current) return;
      clearDraft(recipeId);
      setOffer(null);
      ready.current = true;
    },
    /** Stops autosaving (after a successful save or delete) and removes the draft. */
    finish() {
      ready.current = false;
      clearDraft(recipeId);
    },
    /** Autosaves again, for a form that was emptied and stays on screen (a new recipe). */
    restart() {
      ready.current = true;
    },
  };
}
