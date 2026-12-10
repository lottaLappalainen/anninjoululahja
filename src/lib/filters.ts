import type { RecipeListItem } from "./listItem";
import { MEAL_TYPES, type MealType } from "./schema";
import { matchesSearch } from "./search";

export const PROTEIN_STEPS = [10, 20, 30, 40] as const;
/** When around training: 30 min / 1 h / 2 h before, or after. One at a time. */
export const WORKOUT_OPTIONS = ["30", "60", "120", "post"] as const;
export const TIME_STEPS = [15, 30, 60] as const;
export const RATING_STEPS = [3, 4, 5] as const;
export const SORT_KEYS = [
  "newest",
  "rating",
  "protein",
  "fastest",
  "cheapest",
] as const;

export type ProteinStep = (typeof PROTEIN_STEPS)[number];
export type TimeStep = (typeof TIME_STEPS)[number];
export type RatingStep = (typeof RATING_STEPS)[number];
export type SortKey = (typeof SORT_KEYS)[number];
export type Tried = "yes" | "no";
export type Workout = (typeof WORKOUT_OPTIONS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  newest: "Uusimmat",
  rating: "Parhaiksi arvioidut",
  protein: "Eniten proteiinia",
  fastest: "Nopeimmat",
  cheapest: "Edullisimmat",
};

export type FilterState = {
  q: string;
  meals: MealType[];
  workout: Workout | null;
  vegan: boolean;
  tried: Tried | null;
  protein: ProteinStep | null;
  time: TimeStep | null;
  rating: RatingStep | null;
  sort: SortKey;
};

export const DEFAULT_FILTERS: FilterState = {
  q: "",
  meals: [],
  workout: null,
  vegan: false,
  tried: null,
  protein: null,
  time: null,
  rating: null,
  sort: "newest",
};

type ParamsLike = { get(name: string): string | null };

const pick = <T extends number | string>(
  allowed: readonly T[],
  raw: string | null,
): T | null => {
  if (raw === null) return null;
  return allowed.find((a) => String(a) === raw) ?? null;
};

/**
 * Reads filters from the URL query. Unknown or broken values are ignored, so an old
 * or hand-edited link never breaks the page.
 */
export function parseFilters(params: ParamsLike): FilterState {
  const meals = (params.get("meal") ?? "")
    .split(",")
    .filter((m): m is MealType =>
      (MEAL_TYPES as readonly string[]).includes(m),
    );
  return {
    q: params.get("q") ?? "",
    meals: MEAL_TYPES.filter((m) => meals.includes(m)),
    // "pw=1" is from before the timing options; the old yes/no became the 2 h slot.
    workout:
      params.get("pw") === "1"
        ? "120"
        : pick(WORKOUT_OPTIONS, params.get("pw")),
    vegan: params.get("vegan") === "1",
    tried: pick(["yes", "no"] as const, params.get("tried")),
    protein: pick(PROTEIN_STEPS, params.get("protein")),
    time: pick(TIME_STEPS, params.get("time")),
    rating: pick(RATING_STEPS, params.get("rating")),
    sort: pick(SORT_KEYS, params.get("sort")) ?? "newest",
  };
}

/** Writes filters as a query string, leaving out defaults so links stay short. */
export function serializeFilters(state: FilterState): string {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q);
  if (state.meals.length)
    params.set(
      "meal",
      MEAL_TYPES.filter((m) => state.meals.includes(m)).join(","),
    );
  if (state.workout) params.set("pw", state.workout);
  if (state.vegan) params.set("vegan", "1");
  if (state.tried) params.set("tried", state.tried);
  if (state.protein !== null) params.set("protein", String(state.protein));
  if (state.time !== null) params.set("time", String(state.time));
  if (state.rating !== null) params.set("rating", String(state.rating));
  if (state.sort !== "newest") params.set("sort", state.sort);
  return params.toString();
}

/** How many filters are on (search and sort are not counted). */
export function countActiveFilters(state: FilterState): number {
  return (
    state.meals.length +
    Number(state.workout !== null) +
    Number(state.vegan) +
    Number(state.tried !== null) +
    Number(state.protein !== null) +
    Number(state.time !== null) +
    Number(state.rating !== null)
  );
}

/** Clears every filter but keeps the search text and the sort order. */
export function clearFilters(state: FilterState): FilterState {
  return { ...DEFAULT_FILTERS, q: state.q, sort: state.sort };
}

/**
 * AND across groups, OR within the meal types. A recipe with no value for an active
 * numeric filter (e.g. no protein figure) is left out.
 */
export function matchesFilters(
  item: RecipeListItem,
  state: FilterState,
): boolean {
  if (state.q && !matchesSearch(item.searchText, state.q)) return false;
  if (
    state.meals.length &&
    !state.meals.some((m) => item.mealTypes.includes(m))
  )
    return false;
  if (state.workout === "post" && !item.postWorkout) return false;
  if (
    state.workout !== null &&
    state.workout !== "post" &&
    item.preWorkoutMin !== Number(state.workout)
  )
    return false;
  if (state.vegan && !item.vegan) return false;
  if (state.tried === "yes" && !item.cooked) return false;
  if (state.tried === "no" && item.cooked) return false;
  if (
    state.protein !== null &&
    (item.proteinPerServingG === null ||
      item.proteinPerServingG < state.protein)
  )
    return false;
  if (
    state.time !== null &&
    (item.totalTimeMin === null || item.totalTimeMin > state.time)
  )
    return false;
  if (
    state.rating !== null &&
    (item.rating === null || item.rating < state.rating)
  )
    return false;
  return true;
}

/** Sorts a copy. Recipes without the sorted value go last; ties keep newest first. */
export function sortItems(
  items: readonly RecipeListItem[],
  sort: SortKey,
): RecipeListItem[] {
  const newestFirst = (a: RecipeListItem, b: RecipeListItem) =>
    b.createdAt.localeCompare(a.createdAt);
  const by =
    (value: (i: RecipeListItem) => number | null, direction: 1 | -1) =>
    (a: RecipeListItem, b: RecipeListItem) => {
      const va = value(a);
      const vb = value(b);
      if (va === null && vb === null) return newestFirst(a, b);
      if (va === null) return 1;
      if (vb === null) return -1;
      return (va - vb) * direction || newestFirst(a, b);
    };
  const compare = {
    newest: newestFirst,
    rating: by((i) => i.rating, -1),
    protein: by((i) => i.proteinPerServingG, -1),
    fastest: by((i) => i.totalTimeMin, 1),
    // A partial price (some products missing) looks cheaper than it is: such recipes come
    // after every recipe with a complete price, then recipes with no price at all.
    cheapest: (a: RecipeListItem, b: RecipeListItem) => {
      const rank = (i: RecipeListItem) =>
        i.cheapestEur === null ? 2 : i.priceComplete ? 0 : 1;
      return rank(a) - rank(b) || by((i) => i.cheapestEur, 1)(a, b);
    },
  }[sort];
  return [...items].sort(compare);
}

export function applyFilters(
  items: readonly RecipeListItem[],
  state: FilterState,
): RecipeListItem[] {
  return sortItems(
    items.filter((item) => matchesFilters(item, state)),
    state.sort,
  );
}
