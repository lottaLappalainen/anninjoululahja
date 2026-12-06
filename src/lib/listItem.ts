import { estimatePrice } from "./derive";
import { MEAL_LABELS } from "./labels";
import type { MealType, Recipe } from "./schema";
import { buildSearchText } from "./search";

/**
 * The lightweight shape the recipe list needs. Built on the server so the browser
 * doesn't receive steps, notes or products for every recipe.
 */
export type RecipeListItem = {
  id: string;
  title: string;
  image: string | null;
  mealTypes: MealType[];
  vegan: boolean;
  preWorkout: boolean;
  totalTimeMin: number | null;
  proteinPerServingG: number | null;
  nutritionEstimated: boolean;
  cooked: boolean;
  rating: number | null;
  createdAt: string;
  /** Lower of the K and S estimates, for "Edullisimmat". */
  cheapestEur: number | null;
  /** Pre-normalised text for search. */
  searchText: string;
};

export function toListItem(recipe: Recipe): RecipeListItem {
  const prices = [
    estimatePrice(recipe, "K"),
    estimatePrice(recipe, "S"),
  ].filter((p): p is number => p !== null);
  return {
    id: recipe.id,
    title: recipe.title,
    image: recipe.image,
    mealTypes: recipe.mealTypes,
    vegan: recipe.vegan,
    preWorkout: recipe.preWorkout,
    totalTimeMin: recipe.totalTimeMin,
    proteinPerServingG: recipe.proteinPerServingG,
    nutritionEstimated: recipe.nutritionEstimated,
    cooked: recipe.cooked,
    rating: recipe.rating,
    createdAt: recipe.createdAt,
    cheapestEur: prices.length ? Math.min(...prices) : null,
    searchText: buildSearchText([
      recipe.title,
      ...recipe.ingredients.map((i) => i.name),
      ...recipe.tags,
      ...recipe.mealTypes.map((m) => MEAL_LABELS[m]),
    ]),
  };
}
