import type { Ingredient, Recipe, StoreKey } from "./schema";

type PriceFields = Pick<Recipe, "ingredients" | "priceOverrideEur">;

/**
 * The price estimate for one store, in whole euros: the manual override when set,
 * otherwise the sum of linked product prices for non-staple ingredients.
 * Returns null when there is no override and no linked product.
 * Shared by the recipe page, the list sort and the future price filter.
 */
export function estimatePrice(
  recipe: PriceFields,
  store: StoreKey,
): number | null {
  const override = recipe.priceOverrideEur[store];
  if (override !== null) return Math.round(override);
  let sum = 0;
  let found = false;
  for (const i of recipe.ingredients) {
    const product = i.products[store];
    if (i.staple || product === null) continue;
    sum += product.priceEur;
    found = true;
  }
  return found ? Math.round(sum) : null;
}

/**
 * True when the store's estimate covers the whole recipe: set by hand, or every
 * non-staple ingredient has a product. False means the estimate is only a partial sum.
 */
export function priceIsComplete(recipe: PriceFields, store: StoreKey): boolean {
  return (
    recipe.priceOverrideEur[store] !== null ||
    missingProducts(recipe, store).length === 0
  );
}

/** Non-staple ingredients that have no product chosen for the store. */
export function missingProducts(
  recipe: Pick<Recipe, "ingredients">,
  store: StoreKey,
): Ingredient[] {
  return recipe.ingredients.filter(
    (i) => !i.staple && i.products[store] === null,
  );
}

/** The oldest price check date among the store's linked products ("YYYY-MM-DD"), or null. */
export function oldestPriceCheck(
  recipe: Pick<Recipe, "ingredients">,
  store: StoreKey,
): string | null {
  let oldest: string | null = null;
  for (const i of recipe.ingredients) {
    const product = i.products[store];
    if (i.staple || product === null) continue;
    if (oldest === null || product.priceCheckedAt < oldest)
      oldest = product.priceCheckedAt;
  }
  return oldest;
}
