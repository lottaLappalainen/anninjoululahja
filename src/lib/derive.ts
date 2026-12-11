import type { Recipe } from "./schema";

type PriceFields = Pick<Recipe, "ingredients" | "priceOverrideEur">;

/**
 * The recipe's price estimate in whole euros, based on S-kaupat prices.
 * The saved S estimate (priceOverrideEur.S) when set; otherwise the sum of the S
 * products, but only when every non-staple ingredient has one, so a partial sum never
 * looks like the full price. Null when there is nothing to estimate from.
 * K data may still be stored from older versions but is no longer used.
 * Shared by the recipe page, the list sort and the editor.
 */
export function priceEstimate(recipe: PriceFields): number | null {
  const saved = recipe.priceOverrideEur.S;
  if (saved !== null) return Math.round(saved);
  const toBuy = recipe.ingredients.filter((i) => !i.staple);
  if (toBuy.length === 0) return null;
  let sum = 0;
  for (const i of toBuy) {
    const product = i.products.S;
    if (product === null) return null;
    sum += product.priceEur;
  }
  return Math.round(sum);
}
