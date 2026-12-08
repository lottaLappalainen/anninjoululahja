import { z } from "zod";
import { newRecipeId } from "./ids";
import {
  RecipeId,
  RecipeInput,
  type Recipe,
  type RecipesDocument,
} from "./schema";

export type Rating = 1 | 2 | 3 | 4 | 5;

export type Mutation =
  | { type: "upsertRecipe"; recipe: RecipeInput }
  | { type: "deleteRecipe"; id: string }
  | { type: "setCooked"; id: string; cooked: boolean }
  | { type: "setRating"; id: string; rating: Rating | null };

/**
 * Validates a mutation that arrived from the browser. Anyone with the link can send one,
 * so the server parses every mutation with this before applying it; unknown fields are rejected.
 */
export const MutationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("upsertRecipe"), recipe: RecipeInput }),
  z.strictObject({ type: z.literal("deleteRecipe"), id: RecipeId }),
  z.strictObject({
    type: z.literal("setCooked"),
    id: RecipeId,
    cooked: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("setRating"),
    id: RecipeId,
    rating: z
      .union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
      ])
      .nullable(),
  }),
]) satisfies z.ZodType<Mutation>;

export type MutationError = "not_found" | "not_cooked";

export type MutationResult =
  | { ok: true; doc: RecipesDocument; recipe: Recipe | null }
  | { ok: false; error: MutationError };

/**
 * Applies one mutation to a document without side effects. Returns a new document;
 * the input is never changed. `now` is an ISO time, passed in so tests are deterministic.
 * The result is not validated here: the caller validates the whole document before saving.
 */
export function applyMutationTo(
  doc: RecipesDocument,
  m: Mutation,
  now: string,
): MutationResult {
  switch (m.type) {
    case "upsertRecipe":
      return upsertRecipe(doc, m.recipe, now);
    case "deleteRecipe": {
      if (!doc.recipes.some((r) => r.id === m.id))
        return { ok: false, error: "not_found" };
      return {
        ok: true,
        doc: withRecipes(
          doc,
          doc.recipes.filter((r) => r.id !== m.id),
          now,
        ),
        recipe: null,
      };
    }
    case "setCooked":
      // Unmarking cooked also clears the rating.
      return updateRecipe(doc, m.id, now, (r) => ({
        ...r,
        cooked: m.cooked,
        rating: m.cooked ? r.rating : null,
      }));
    case "setRating": {
      const current = doc.recipes.find((r) => r.id === m.id);
      if (!current) return { ok: false, error: "not_found" };
      if (m.rating !== null && !current.cooked)
        return { ok: false, error: "not_cooked" };
      return updateRecipe(doc, m.id, now, (r) => ({ ...r, rating: m.rating }));
    }
  }
}

/** Applies mutations in order; stops at the first error. Used to save many changes as one version. */
export function applyMutationsTo(
  doc: RecipesDocument,
  ms: Mutation[],
  now: string,
): MutationResult {
  let current: MutationResult = { ok: true, doc, recipe: null };
  for (const m of ms) {
    current = applyMutationTo(current.doc, m, now);
    if (!current.ok) return current;
  }
  return current;
}

function upsertRecipe(
  doc: RecipesDocument,
  input: RecipeInput,
  now: string,
): MutationResult {
  const existing = input.id
    ? doc.recipes.find((r) => r.id === input.id)
    : undefined;
  if (existing) {
    // Full edit: the id and creation time stay. Cooked and rating also stay as saved:
    // they change only through setCooked/setRating, so an edit form opened earlier (or a
    // restored draft) can never undo a "Kokattu" tap or stars given in the meantime.
    const recipe: Recipe = {
      ...input,
      id: existing.id,
      cooked: existing.cooked,
      rating: existing.rating,
      createdAt: existing.createdAt,
      updatedAt: now,
    };
    return {
      ok: true,
      doc: withRecipes(
        doc,
        doc.recipes.map((r) => (r.id === existing.id ? recipe : r)),
        now,
      ),
      recipe,
    };
  }
  let id = input.id ?? newRecipeId(input.title);
  while (doc.recipes.some((r) => r.id === id)) id = newRecipeId(input.title);
  const recipe: Recipe = { ...input, id, createdAt: now, updatedAt: now };
  return {
    ok: true,
    doc: withRecipes(doc, [...doc.recipes, recipe], now),
    recipe,
  };
}

function updateRecipe(
  doc: RecipesDocument,
  id: string,
  now: string,
  change: (r: Recipe) => Recipe,
): MutationResult {
  const current = doc.recipes.find((r) => r.id === id);
  if (!current) return { ok: false, error: "not_found" };
  const recipe = { ...change(current), updatedAt: now };
  return {
    ok: true,
    doc: withRecipes(
      doc,
      doc.recipes.map((r) => (r.id === id ? recipe : r)),
      now,
    ),
    recipe,
  };
}

function withRecipes(
  doc: RecipesDocument,
  recipes: Recipe[],
  now: string,
): RecipesDocument {
  return { ...doc, updatedAt: now, recipes };
}
