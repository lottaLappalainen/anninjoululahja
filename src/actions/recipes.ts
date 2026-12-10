"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { guardedSave, type SaveResult } from "@/lib/guardedSave";
import type { Rating } from "@/lib/mutations";
import { clientIp, writeRateLimiter } from "@/lib/rateLimit";
import { applyMutation } from "@/lib/recipes";
import type { RecipeInput } from "@/lib/schema";
import { getStorage } from "@/lib/storage";

/*
 * The only way the browser can change recipes. The parameter types are for callers;
 * the values are untrusted and validated again in guardedSave.
 */

/**
 * Validates and saves one change, then deletes the photos that save left unused (replaced,
 * removed, or the recipe was deleted). The save works them out from the document it read
 * and the one it wrote, inside the save lock, so a cached copy can never decide which
 * photo goes, and a photo another recipe still shows is kept.
 */
async function run(mutation: unknown): Promise<SaveResult> {
  const ip = clientIp(await headers());
  let unused: string[] = [];
  const result = await guardedSave(mutation, ip, {
    limiter: writeRateLimiter(),
    apply: async (m) => {
      const saved = await applyMutation(m);
      if (saved.ok) unused = saved.unusedPhotos;
      return saved;
    },
  });
  if (result.ok) deletePhotosAfterResponse(unused);
  return result;
}

/**
 * Deletes the given photos after the response is sent. Decided with the user: deleted
 * right away, so a recipe restored from an older backup may come back without its photo.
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
  return run({ type: "upsertRecipe", recipe });
}

export async function deleteRecipe(id: string): Promise<SaveResult> {
  return run({ type: "deleteRecipe", id });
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
