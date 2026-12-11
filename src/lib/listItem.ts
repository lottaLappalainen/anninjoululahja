import { pricePerServing } from "./derive";
import { MEAL_LABELS } from "./labels";
import {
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
  /** The S-kaupat price estimate per serving (see pricePerServing), for "Edullisimmat". */
  priceEur: number | null;
  /** Pre-normalised text for search. */
  searchText: string;
};

export function toListItem(recipe: Recipe): RecipeListItem {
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
    priceEur: pricePerServing(recipe),
    searchText: buildSearchText([
      recipe.title,
      ...recipe.ingredients.map((i) => i.name),
      ...recipe.tags,
      ...recipe.mealTypes.map((m) => MEAL_LABELS[m]),
    ]),
  };
}
