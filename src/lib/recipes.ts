import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import type { Mutation } from "./mutations";
import type { Recipe } from "./schema";
import { getStorage } from "./storage";
import { commit, readLatestDocument, type CommitResult } from "./store";

export const RECIPES_TAG = "recipes";

/**
 * All recipes, cached in Next's data cache under the "recipes" tag.
 * Saves through applyMutation expire the cache at once. Changes made outside
 * the app (seed or import scripts) show up within about a minute.
 */
export async function getRecipes(): Promise<Recipe[]> {
  "use cache";
  cacheTag(RECIPES_TAG);
  cacheLife("minutes");
  const doc = await readLatestDocument(getStorage());
  return doc.recipes;
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  return (await getRecipes()).find((r) => r.id === id) ?? null;
}

/**
 * Saves one change as a new version and expires the cache, so the next read
 * (and, in a Server Action, the refreshed page) shows it. Call from Server Actions.
 */
export async function applyMutation(mutation: Mutation): Promise<CommitResult> {
  const result = await commit(getStorage(), [mutation]);
  if (result.ok) revalidateTag(RECIPES_TAG, { expire: 0 });
  return result;
}
