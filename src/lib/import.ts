import type { z } from "zod";
import type { Mutation } from "./mutations";
import { Recipe, type RecipeInput, type RecipesDocument } from "./schema";

export interface ImportFile {
  name: string;
  text: string;
}

export interface ImportPlan {
  mutations: Mutation[];
  added: string[];
  updated: string[];
  unchanged: string[];
  invalid: { name: string; error?: string; issues?: z.core.$ZodIssue[] }[];
}

/**
 * Decides what an import of recipe files changes, without saving anything.
 * Each file must be one valid recipe named <id>.json. For a recipe that already exists,
 * the fields she controls in the app (cooked, rating, photo) are kept from the saved copy.
 */
export function planImport(doc: RecipesDocument, files: ImportFile[]): ImportPlan {
  const plan: ImportPlan = { mutations: [], added: [], updated: [], unchanged: [], invalid: [] };
  const seen = new Set<string>();

  for (const file of files) {
    let raw: unknown;
    try {
      raw = JSON.parse(file.text);
    } catch (e) {
      plan.invalid.push({ name: file.name, error: `JSON ei kelpaa: ${(e as Error).message}` });
      continue;
    }
    const parsed = Recipe.safeParse(raw);
    if (!parsed.success) {
      plan.invalid.push({ name: file.name, issues: parsed.error.issues });
      continue;
    }
    const recipe = parsed.data;
    if (file.name !== `${recipe.id}.json`) {
      plan.invalid.push({ name: file.name, error: `Tiedoston nimen pitää olla ${recipe.id}.json` });
      continue;
    }
    if (seen.has(recipe.id)) {
      plan.invalid.push({ name: file.name, error: `Tunniste ${recipe.id} on jo toisessa tiedostossa` });
      continue;
    }
    seen.add(recipe.id);

    const { createdAt: _c, updatedAt: _u, ...fromFile } = recipe;
    const existing = doc.recipes.find((r) => r.id === recipe.id);
    if (!existing) {
      plan.mutations.push({ type: "upsertRecipe", recipe: fromFile });
      plan.added.push(recipe.title);
      continue;
    }
    const input: RecipeInput = {
      ...fromFile,
      cooked: existing.cooked,
      rating: existing.rating,
      image: existing.image,
    };
    const { createdAt: _ec, updatedAt: _eu, ...saved } = existing;
    if (sameJson(saved, input)) {
      plan.unchanged.push(recipe.title);
    } else {
      plan.mutations.push({ type: "upsertRecipe", recipe: input });
      plan.updated.push(recipe.title);
    }
  }
  return plan;
}

/** Deep equality that ignores key order. */
function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
}

function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, sorted((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}
