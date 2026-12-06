"use server";

import { headers } from "next/headers";
import { guardedSave, type SaveResult } from "@/lib/guardedSave";
import type { Rating } from "@/lib/mutations";
import { clientIp, writeRateLimiter } from "@/lib/rateLimit";
import { applyMutation } from "@/lib/recipes";
import type { RecipeInput } from "@/lib/schema";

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
