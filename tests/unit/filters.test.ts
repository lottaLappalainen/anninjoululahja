import { describe, expect, test } from "vitest";
import {
  DEFAULT_FILTERS,
  applyFilters,
  clearFilters,
  countActiveFilters,
  parseFilters,
  serializeFilters,
  sortItems,
  type FilterState,
} from "@/lib/filters";
import { toListItem, type RecipeListItem } from "@/lib/listItem";
import { buildSearchText, matchesSearch, normalizeSearch } from "@/lib/search";
import { loadSeed, makeRecipe, product } from "./fixtures";

const ingredient = (name: string, priceS?: number) => ({
  id: name.slice(0, 8),
  amount: "1",
  name,
  staple: false,
  products: { K: null, S: priceS === undefined ? null : product(priceS) },
});

const items: RecipeListItem[] = [
  toListItem(
    makeRecipe({
      id: "puuro-aaaa",
      title: "Proteiinipuuro",
      mealTypes: ["aamupala", "iltapala"],
      vegan: true,
      preWorkoutMin: 30,
      totalTimeMin: 10,
      proteinPerServingG: 31,
      ingredients: [ingredient("kaurahiutaleita", 2)],
      createdAt: "2026-12-03T10:00:00Z",
    }),
  ),
  toListItem(
    makeRecipe({
      id: "kanapasta-bbbb",
      title: "Kana-pestopasta",
      mealTypes: ["lounas", "paivallinen"],
      totalTimeMin: 25,
      proteinPerServingG: 42,
      cooked: true,
      rating: 5,
      tags: ["pasta"],
      ingredients: [ingredient("kananrintafileetä", 12)],
      createdAt: "2026-12-01T10:00:00Z",
    }),
  ),
  toListItem(
    makeRecipe({
      id: "kakku-cccc",
      title: "Mustikkakakku",
      mealTypes: ["jalkiruoka"],
      totalTimeMin: null,
      proteinPerServingG: null,
      cooked: true,
      rating: 3,
      createdAt: "2026-12-02T10:00:00Z",
    }),
  ),
];

const ids = (list: RecipeListItem[]) => list.map((i) => i.id);
const run = (patch: Partial<FilterState>) =>
  ids(applyFilters(items, { ...DEFAULT_FILTERS, ...patch }));

describe("search", () => {
  test("normalises with Finnish rules and keeps ä/ö", () => {
    expect(normalizeSearch("  Päivällinen   ÖLJY ")).toBe("päivällinen öljy");
  });

  test("every word must match (AND), in title, ingredients, tags or meal names", () => {
    const text = buildSearchText([
      "Kana-pestopasta",
      "kananrintafileetä",
      "pasta",
      "Lounas",
    ]);
    expect(matchesSearch(text, "kana pasta")).toBe(true);
    expect(matchesSearch(text, "KANA lounas")).toBe(true);
    expect(matchesSearch(text, "kana tofu")).toBe(false);
    expect(matchesSearch(text, "")).toBe(true);
  });

  test("ä is not the same as a", () => {
    const text = buildSearchText(["Päivällinen"]);
    expect(matchesSearch(text, "paivallinen")).toBe(false);
  });

  test("finds recipes by ingredient and by the playful meal name", () => {
    expect(run({ q: "kaura" })).toEqual(["puuro-aaaa"]);
    expect(run({ q: "iltsukka" })).toEqual(["puuro-aaaa"]);
  });
});

describe("filters", () => {
  test("default shows everything, newest first", () => {
    expect(run({})).toEqual(["puuro-aaaa", "kakku-cccc", "kanapasta-bbbb"]);
  });

  test("meal types are OR within the group", () => {
    expect(run({ meals: ["aamupala", "jalkiruoka"] }).sort()).toEqual([
      "kakku-cccc",
      "puuro-aaaa",
    ]);
  });

  test("groups combine with AND", () => {
    expect(run({ meals: ["aamupala", "lounas"], vegan: true })).toEqual([
      "puuro-aaaa",
    ]);
    expect(run({ meals: ["lounas"], workout: "30" })).toEqual([]);
  });

  test("quick toggles", () => {
    expect(run({ workout: "30" })).toEqual(["puuro-aaaa"]);
    expect(run({ vegan: true })).toEqual(["puuro-aaaa"]);
    expect(run({ tried: "yes" }).sort()).toEqual([
      "kakku-cccc",
      "kanapasta-bbbb",
    ]);
    expect(run({ tried: "no" })).toEqual(["puuro-aaaa"]);
  });

  test("protein is a minimum and leaves out recipes without a value", () => {
    expect(run({ protein: 30 }).sort()).toEqual([
      "kanapasta-bbbb",
      "puuro-aaaa",
    ]);
    expect(run({ protein: 40 })).toEqual(["kanapasta-bbbb"]);
    expect(run({ protein: 10 })).not.toContain("kakku-cccc");
  });

  test("time is a maximum and leaves out recipes without a value", () => {
    expect(run({ time: 15 })).toEqual(["puuro-aaaa"]);
    expect(run({ time: 30 }).sort()).toEqual(["kanapasta-bbbb", "puuro-aaaa"]);
  });

  test("rating is a minimum and needs a rating", () => {
    expect(run({ rating: 3 }).sort()).toEqual(["kakku-cccc", "kanapasta-bbbb"]);
    expect(run({ rating: 5 })).toEqual(["kanapasta-bbbb"]);
  });

  test("counting and clearing keep search and sort", () => {
    const state: FilterState = {
      ...DEFAULT_FILTERS,
      q: "kana",
      sort: "protein",
      meals: ["lounas", "aamupala"],
      vegan: true,
      rating: 4,
    };
    expect(countActiveFilters(state)).toBe(4);
    expect(clearFilters(state)).toEqual({
      ...DEFAULT_FILTERS,
      q: "kana",
      sort: "protein",
    });
  });
});

describe("sorting", () => {
  test("missing values go last", () => {
    expect(ids(sortItems(items, "protein"))).toEqual([
      "kanapasta-bbbb",
      "puuro-aaaa",
      "kakku-cccc",
    ]);
    expect(ids(sortItems(items, "fastest"))).toEqual([
      "puuro-aaaa",
      "kanapasta-bbbb",
      "kakku-cccc",
    ]);
    expect(ids(sortItems(items, "rating"))).toEqual([
      "kanapasta-bbbb",
      "kakku-cccc",
      "puuro-aaaa",
    ]);
    expect(ids(sortItems(items, "cheapest"))).toEqual([
      "puuro-aaaa",
      "kanapasta-bbbb",
      "kakku-cccc",
    ]);
  });

  test("cheapest treats a recipe with only some products priced as unpriced", () => {
    const partial = toListItem(
      makeRecipe({
        id: "osittain-dddd",
        // 1 € linked, but the second ingredient has no product: a partial sum is no estimate.
        ingredients: [ingredient("tofua", 1), ingredient("riisiä")],
      }),
    );
    expect(partial.priceEur).toBeNull();
    expect(ids(sortItems([partial, ...items], "cheapest"))).toEqual([
      "puuro-aaaa",
      "kanapasta-bbbb",
      "kakku-cccc",
      "osittain-dddd",
    ]);
  });

  test("does not change the original order", () => {
    const before = ids(items);
    sortItems(items, "protein");
    expect(ids(items)).toEqual(before);
  });
});

describe("URL", () => {
  test("round-trips every filter", () => {
    const state: FilterState = {
      q: "kana pasta",
      meals: ["paivallinen", "aamupala"],
      workout: "60",
      vegan: true,
      tried: "no",
      protein: 20,
      time: 30,
      rating: 4,
      sort: "cheapest",
    };
    const parsed = parseFilters(new URLSearchParams(serializeFilters(state)));
    expect(parsed).toEqual({ ...state, meals: ["aamupala", "paivallinen"] });
  });

  test("defaults give an empty query", () => {
    expect(serializeFilters(DEFAULT_FILTERS)).toBe("");
  });

  test("ignores unknown and broken values", () => {
    const parsed = parseFilters(
      new URLSearchParams(
        "meal=aamupala,pizza&protein=25&time=abc&rating=9&tried=maybe&sort=x&pw=yes",
      ),
    );
    expect(parsed).toEqual({ ...DEFAULT_FILTERS, meals: ["aamupala"] });
  });

  test("workout timing in the URL, and old pw=1 links mean 2 h before", () => {
    for (const workout of ["30", "60", "120", "post"] as const) {
      const query = serializeFilters({ ...DEFAULT_FILTERS, workout });
      expect(query).toBe(`pw=${workout}`);
      expect(parseFilters(new URLSearchParams(query)).workout).toBe(workout);
    }
    expect(parseFilters(new URLSearchParams("pw=1")).workout).toBe("120");
  });
});

describe("workout filter", () => {
  test("a pre-workout slot shows only recipes with exactly that slot", () => {
    expect(run({ workout: "30" })).toEqual(["puuro-aaaa"]);
    expect(run({ workout: "60" })).toEqual([]);
    expect(run({ workout: "120" })).toEqual([]);
  });

  test("after training = at least 20 g protein per serving", () => {
    // puuro 31 g, kanapasta 42 g; kakku has no protein figure.
    expect(run({ workout: "post" }).sort()).toEqual([
      "kanapasta-bbbb",
      "puuro-aaaa",
    ]);
    const at = (g: number | null) =>
      toListItem(makeRecipe({ proteinPerServingG: g })).postWorkout;
    expect([at(19.9), at(20), at(null)]).toEqual([false, true, false]);
  });

  test("counts as one active filter and is cleared", () => {
    const state = { ...DEFAULT_FILTERS, workout: "post" as const };
    expect(countActiveFilters(state)).toBe(1);
    expect(clearFilters(state).workout).toBeNull();
  });
});

describe("list items", () => {
  test("every seed recipe becomes a list item without steps or products", () => {
    const seed = loadSeed();
    const list = seed.recipes.map(toListItem);
    expect(list).toHaveLength(seed.recipes.length);
    for (const item of list) {
      expect(item).not.toHaveProperty("steps");
      expect(item).not.toHaveProperty("ingredients");
      expect(item.searchText).toBe(item.searchText.toLocaleLowerCase("fi"));
    }
  });

  test("the price is the S estimate per serving; K is ignored", () => {
    const item = toListItem(
      makeRecipe({ priceOverrideEur: { K: 4, S: 11.6 } }),
    );
    expect(item.priceEur).toBeCloseTo(5.8); // 11.6 € / 2 servings
    expect(
      toListItem(makeRecipe({ priceOverrideEur: { K: 4, S: null } })).priceEur,
    ).toBeNull();
  });

  test("the saved S estimate wins over the product sum", () => {
    const item = toListItem(
      makeRecipe({
        ingredients: [ingredient("tofua", 2)],
        priceOverrideEur: { K: null, S: 9 },
      }),
    );
    expect(item.priceEur).toBe(4.5);
  });
});
