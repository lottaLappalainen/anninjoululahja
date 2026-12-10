import { estimatePrice, priceIsComplete } from "./derive";
import { MEAL_LABELS } from "./labels";
import {
  STORE_KEYS,
  isPostWorkout,
  type MealType,
  type PreWorkoutMin,
  type Recipe,
} from "./schema";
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
  preWorkoutMin: PreWorkoutMin;
  /** At least POST_WORKOUT_PROTEIN_G protein per serving. */
  postWorkout: boolean;
  totalTimeMin: number | null;
  proteinPerServingG: number | null;
  nutritionEstimated: boolean;
  cooked: boolean;
  rating: number | null;
  createdAt: string;
  /**
   * Lower of the K and S estimates, for "Edullisimmat". A complete estimate (every product
   * chosen, or set by hand) is preferred over a partial one, which would look too cheap.
   */
  cheapestEur: number | null;
  /** False when cheapestEur is a partial sum (some products missing). */
  priceComplete: boolean;
  /** Pre-normalised text for search. */
  searchText: string;
};

export function toListItem(recipe: Recipe): RecipeListItem {
  const prices = STORE_KEYS.map((store) => ({
    value: estimatePrice(recipe, store),
    complete: priceIsComplete(recipe, store),
  })).filter(
    (p): p is { value: number; complete: boolean } => p.value !== null,
  );
  const complete = prices.filter((p) => p.complete);
  const pool = complete.length > 0 ? complete : prices;
  return {
    id: recipe.id,
    title: recipe.title,
    image: recipe.image,
    mealTypes: recipe.mealTypes,
    vegan: recipe.vegan,
    preWorkoutMin: recipe.preWorkoutMin,
    postWorkout: isPostWorkout(recipe.proteinPerServingG),
    totalTimeMin: recipe.totalTimeMin,
    proteinPerServingG: recipe.proteinPerServingG,
    nutritionEstimated: recipe.nutritionEstimated,
    cooked: recipe.cooked,
    rating: recipe.rating,
    createdAt: recipe.createdAt,
    cheapestEur: pool.length ? Math.min(...pool.map((p) => p.value)) : null,
    priceComplete: complete.length > 0,
    searchText: buildSearchText([
      recipe.title,
      ...recipe.ingredients.map((i) => i.name),
      ...recipe.tags,
      ...recipe.mealTypes.map((m) => MEAL_LABELS[m]),
    ]),
  };
}
