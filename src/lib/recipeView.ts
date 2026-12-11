import type { Recipe } from "./schema";

export type Fact = { value: string; label?: string };

const grams = (n: number, estimated: boolean) =>
  `${estimated ? "n. " : ""}${Math.round(n)} g`;

/**
 * The facts row under the title, without the price (see PriceFact).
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
