"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { guardedSave, type SaveResult } from "@/lib/guardedSave";
import type { Rating } from "@/lib/mutations";
import { unusedPhotos } from "@/lib/photo";
import { clientIp, writeRateLimiter } from "@/lib/rateLimit";
import { applyMutation, getRecipe } from "@/lib/recipes";
import type { Recipe, RecipeInput } from "@/lib/schema";
import { getStorage } from "@/lib/storage";

/*
 * The only way the browser can change recipes. The parameter types are for callers;
 * the values are untrusted and validated again in guardedSave.
 */

async function run(mutation: unknown): Promise<SaveResult> {
  const ip = clientIp(await headers());
  return guardedSave(mutation, ip, {
    limiter: writeRateLimiter(),
    apply: applyMutation,
  });
}

/** The recipe as saved now, read before a change so its old photo is known. */
async function current(id: unknown): Promise<Recipe | null> {
  return typeof id === "string" ? getRecipe(id) : null;
}

/**
 * Deletes photos the saved recipes no longer use (replaced, removed, or the recipe was
 * deleted), after the response is sent. Decided with the user: deleted right away, so a
 * recipe restored from an older backup may come back without its photo.
 */
function deletePhotosAfterResponse(urls: string[]) {
  if (urls.length === 0) return;
  after(async () => {
    for (const url of urls) {
      try {
        await getStorage().deleteImage(url);
      } catch (e) {
        console.error("Vanhan kuvan poisto epäonnistui", url, e);
      }
    }
  });
}

export async function saveRecipe(recipe: RecipeInput): Promise<SaveResult> {
  const before = await current(recipe?.id);
  const result = await run({ type: "upsertRecipe", recipe });
  if (result.ok) deletePhotosAfterResponse(unusedPhotos(before, result.recipe));
  return result;
}

export async function deleteRecipe(id: string): Promise<SaveResult> {
  const before = await current(id);
  const result = await run({ type: "deleteRecipe", id });
  if (result.ok) deletePhotosAfterResponse(unusedPhotos(before, null));
  return result;
}

export async function setCooked(
  id: string,
  cooked: boolean,
): Promise<SaveResult> {
  return run({ type: "setCooked", id, cooked });
}

export async function setRating(
  id: string,
  rating: Rating | null,
): Promise<SaveResult> {
  return run({ type: "setRating", id, rating });
}
