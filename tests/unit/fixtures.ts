import { readFileSync } from "node:fs";
import type { Recipe, RecipesDocument } from "@/lib/schema";

export function loadSeed(): RecipesDocument {
  return JSON.parse(readFileSync("data/seed.json", "utf8")) as RecipesDocument;
}

/** A small valid recipe; override any field. */
export function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "testiresepti-ab12",
    title: "Testiresepti",
    source: null,
    image: null,
    mealTypes: ["lounas"],
    tags: [],
    vegan: false,
    preWorkoutMin: null,
    totalTimeMin: 20,
    servings: 2,
    proteinPerServingG: 20,
    carbsPerServingG: 30,
    nutritionEstimated: false,
    ingredients: [],
    priceOverrideEur: { K: null, S: null },
    steps: ["Tee näin."],
    notes: "",
    cooked: false,
    rating: null,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

export const product = (priceEur: number, priceCheckedAt = "2026-12-04") => ({
  name: "Tuote",
  url: null,
  packageSize: "1 kpl",
  priceEur,
  priceCheckedAt,
});

export function makeDoc(recipes: Recipe[]): RecipesDocument {
  return { version: 1, updatedAt: "2026-12-01T10:00:00Z", recipes };
}
