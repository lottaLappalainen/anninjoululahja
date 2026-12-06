import { estimatePrice, missingProducts, oldestPriceCheck } from "./derive";
import type { Ingredient, Product, Recipe, StoreKey } from "./schema";

/** Names shown in the store switch and in link labels. */
export const STORE_LABELS: Record<StoreKey, string> = {
  K: "K-kauppa",
  S: "S-kauppa",
};

/** Where the product links point, for the "open in a new tab" label. */
export const STORE_SITES: Record<StoreKey, string> = {
  K: "K-Ruoan",
  S: "S-kaupat.fi:n",
};

export type Fact = { value: string; label?: string };

const grams = (n: number, estimated: boolean) =>
  `${estimated ? "n. " : ""}${Math.round(n)} g`;

/**
 * The facts row under the title, without the price (which depends on the chosen store).
 * Missing values are left out, never shown as empty labels.
 */
export function recipeFacts(
  r: Pick<
    Recipe,
    | "totalTimeMin"
    | "servings"
    | "proteinPerServingG"
    | "carbsPerServingG"
    | "nutritionEstimated"
  >,
): Fact[] {
  const facts: Fact[] = [];
  if (r.totalTimeMin !== null)
    facts.push({ value: formatMinutes(r.totalTimeMin) });
  if (r.servings !== null) {
    facts.push({
      value: `${r.servings} ${r.servings === 1 ? "annos" : "annosta"}`,
    });
  }
  if (r.proteinPerServingG !== null) {
    facts.push({
      value: grams(r.proteinPerServingG, r.nutritionEstimated),
      label: "proteiinia / annos",
    });
  }
  if (r.carbsPerServingG !== null) {
    facts.push({
      value: grams(r.carbsPerServingG, r.nutritionEstimated),
      label: "hiilihydraatteja / annos",
    });
  }
  return facts;
}

/** 25 → "25 min", 90 → "1 h 30 min", 120 → "2 h". */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export type ShoppingRow = {
  id: string;
  amount: string;
  name: string;
  product: Product | null;
};

export type ShoppingView = {
  /** Ingredients to buy, in recipe order, with the store's product or null. */
  rows: ShoppingRow[];
  /** Pantry staples, listed separately without products. */
  staples: ShoppingRow[];
  /** Rounded estimate in euros, or null when there is nothing to estimate from. */
  estimate: number | null;
  /** True when the estimate is the manual override. */
  overridden: boolean;
  /** Ingredients that have no product for this store. */
  missing: number;
  /** Oldest price check among this store's products ("YYYY-MM-DD"), or null. */
  checkedAt: string | null;
};

/**
 * "Pirkka kaurahiutaleet · 1 kg". The package size is left out when the product name
 * already contains it ("Pirkka täysjyväspagetti 500 g").
 */
export function productText(p: Pick<Product, "name" | "packageSize">): string {
  const size = p.packageSize.trim();
  const norm = (t: string) => t.toLocaleLowerCase("fi").replace(/\s+/g, "");
  if (!size || norm(p.name).includes(norm(size))) return p.name;
  return `${p.name} · ${size}`;
}

const row = (i: Ingredient, store: StoreKey): ShoppingRow => ({
  id: i.id,
  amount: i.amount,
  name: i.name,
  product: i.staple ? null : i.products[store],
});

export function shoppingView(
  r: Pick<Recipe, "ingredients" | "priceOverrideEur">,
  store: StoreKey,
): ShoppingView {
  return {
    rows: r.ingredients.filter((i) => !i.staple).map((i) => row(i, store)),
    staples: r.ingredients.filter((i) => i.staple).map((i) => row(i, store)),
    estimate: estimatePrice(r, store),
    overridden: r.priceOverrideEur[store] !== null,
    missing: missingProducts(r, store).length,
    checkedAt: oldestPriceCheck(r, store),
  };
}

/**
 * Whether the recipe has any store data at all (a product or a price override for K or S).
 * Without any, the page shows a plain ingredient list instead of the store switch.
 */
export function hasStoreData(
  r: Pick<Recipe, "ingredients" | "priceOverrideEur">,
): boolean {
  return (
    r.priceOverrideEur.K !== null ||
    r.priceOverrideEur.S !== null ||
    r.ingredients.some((i) => i.products.K !== null || i.products.S !== null)
  );
}
