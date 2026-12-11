import type { Recipe } from "./schema";

type PriceFields = Pick<Recipe, "ingredients" | "priceOverrideEur">;

/**
 * The whole recipe's estimated cost in euros, based on S-kaupat prices.
 * The saved S estimate (priceOverrideEur.S) when set; otherwise the sum of the S
 * products, but only when every non-staple ingredient has one, so a partial sum never
 * looks like the full price. Null when there is nothing to estimate from.
 * K data may still be stored from older versions but is no longer used.
 */
export function priceEstimate(recipe: PriceFields): number | null {
  const saved = recipe.priceOverrideEur.S;
  if (saved !== null) return saved;
  const toBuy = recipe.ingredients.filter((i) => !i.staple);
  if (toBuy.length === 0) return null;
  let sum = 0;
  for (const i of toBuy) {
    const product = i.products.S;
    if (product === null) return null;
    sum += product.priceEur;
  }
  return sum;
}

/**
 * The estimate per serving, which is what the app shows and sorts by.
 * A recipe without a serving count is treated as one serving.
 * Shared by the recipe page, the list sort and the editor.
 */
export function pricePerServing(
  recipe: PriceFields & Pick<Recipe, "servings">,
): number | null {
  const total = priceEstimate(recipe);
  if (total === null) return null;
  return total / (recipe.servings ?? 1);
}
