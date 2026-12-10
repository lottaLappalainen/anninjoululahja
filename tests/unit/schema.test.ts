// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import { Recipe, RecipeInput, RecipesDocument } from "@/lib/schema";
import { loadSeed, makeDoc, makeRecipe, product } from "./fixtures";

describe("RecipesDocument", () => {
  it("accepts the seed data", () => {
    const result = RecipesDocument.safeParse(loadSeed());
    expect(result.error?.issues).toBeUndefined();
  });

  it("seed covers every meal type, vegan, pre-workout and rated recipes", () => {
    const { recipes } = loadSeed();
    for (const m of [
      "aamupala",
      "lounas",
      "paivallinen",
      "iltapala",
      "jalkiruoka",
    ]) {
      expect(recipes.some((r) => r.mealTypes.includes(m as never))).toBe(true);
    }
    expect(recipes.some((r) => r.vegan)).toBe(true);
    expect(recipes.some((r) => r.preWorkoutMin !== null)).toBe(true);
    expect(recipes.some((r) => r.rating !== null)).toBe(true);
    expect(recipes.some((r) => r.cooked && r.rating === null)).toBe(true);
    expect(
      recipes.some((r) =>
        r.ingredients.some((i) => i.products.K && i.products.S),
      ),
    ).toBe(true);
    expect(
      recipes.some((r) =>
        r.ingredients.every((i) => !i.products.K && !i.products.S),
      ),
    ).toBe(true);
  });

  it("rejects duplicate recipe ids", () => {
    const r = makeRecipe();
    expect(RecipesDocument.safeParse(makeDoc([r, { ...r }])).success).toBe(
      false,
    );
  });

  it("rejects unknown fields", () => {
    expect(
      RecipesDocument.safeParse({ ...makeDoc([]), extra: 1 }).success,
    ).toBe(false);
    expect(Recipe.safeParse({ ...makeRecipe(), extra: 1 }).success).toBe(false);
  });
});

describe("Recipe", () => {
  it("accepts a minimal recipe", () => {
    expect(Recipe.safeParse(makeRecipe()).success).toBe(true);
  });

  it("reads old data with preWorkout: yes becomes the 2 h slot, no becomes none", () => {
    const { preWorkoutMin: _, ...rest } = makeRecipe();
    expect(Recipe.parse({ ...rest, preWorkout: true }).preWorkoutMin).toBe(120);
    expect(
      Recipe.parse({ ...rest, preWorkout: false }).preWorkoutMin,
    ).toBeNull();
    const { createdAt: _c, updatedAt: _u, ...input } = rest;
    expect(
      RecipeInput.parse({ ...input, preWorkout: true }).preWorkoutMin,
    ).toBe(120);
    expect("preWorkout" in Recipe.parse({ ...rest, preWorkout: true })).toBe(
      false,
    );
  });

  it("accepts only 30, 60, 120 or null minutes before training", () => {
    for (const min of [30, 60, 120, null]) {
      expect(
        Recipe.safeParse(makeRecipe({ preWorkoutMin: min as never })).success,
      ).toBe(true);
    }
    expect(
      Recipe.safeParse(makeRecipe({ preWorkoutMin: 45 as never })).success,
    ).toBe(false);
    expect(
      Recipe.safeParse({ ...makeRecipe(), preWorkout: true }).success,
    ).toBe(false);
  });

  it("rejects a rating on a recipe that is not cooked", () => {
    expect(Recipe.safeParse(makeRecipe({ rating: 4 })).success).toBe(false);
    expect(
      Recipe.safeParse(makeRecipe({ cooked: true, rating: 4 })).success,
    ).toBe(true);
  });

  it("rejects a negative price", () => {
    const ingredient = {
      id: "i1",
      amount: "1",
      name: "x",
      staple: false,
      products: { K: product(-1), S: null },
    };
    expect(
      Recipe.safeParse(makeRecipe({ ingredients: [ingredient] })).success,
    ).toBe(false);
    expect(
      Recipe.safeParse(makeRecipe({ priceOverrideEur: { K: -2, S: null } }))
        .success,
    ).toBe(false);
  });

  it("rejects a staple with a product, and repeated ingredient ids", () => {
    const staple = {
      id: "i1",
      amount: "1 tl",
      name: "suolaa",
      staple: true,
      products: { K: product(1), S: null },
    };
    expect(
      Recipe.safeParse(makeRecipe({ ingredients: [staple] })).success,
    ).toBe(false);
    const plain = {
      id: "i1",
      amount: "",
      name: "x",
      staple: false,
      products: { K: null, S: null },
    };
    expect(
      Recipe.safeParse(makeRecipe({ ingredients: [plain, { ...plain }] }))
        .success,
    ).toBe(false);
  });

  it("rejects a blank title, a bad id, a non-http link and an unknown meal type", () => {
    expect(Recipe.safeParse(makeRecipe({ title: "   " })).success).toBe(false);
    expect(
      Recipe.safeParse(makeRecipe({ id: "Iso-Kirjain-ab12" })).success,
    ).toBe(false);
    expect(
      Recipe.safeParse(
        makeRecipe({ source: { name: "x", url: "javascript:alert(1)" } }),
      ).success,
    ).toBe(false);
    expect(
      Recipe.safeParse(makeRecipe({ mealTypes: ["brunssi" as never] })).success,
    ).toBe(false);
  });

  it("trims the title", () => {
    expect(Recipe.parse(makeRecipe({ title: "  Puuro " })).title).toBe("Puuro");
  });
});

describe("RecipeInput", () => {
  it("allows a missing id and needs no timestamps", () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = makeRecipe();
    expect(RecipeInput.safeParse(input).success).toBe(true);
  });

  it("does not accept timestamps from the client", () => {
    expect(RecipeInput.safeParse(makeRecipe()).success).toBe(false);
  });
});

// The guide and JSON schema live in claude/, which is not committed; skip when absent.
const guidePath = "claude/RECIPE_DATA_GUIDE.md";
const jsonSchemaPath = "claude/recipe.schema.json";
const haveGuide = existsSync(guidePath) && existsSync(jsonSchemaPath);

describe.skipIf(!haveGuide)("recipe data guide example", () => {
  const guide = haveGuide ? readFileSync(guidePath, "utf8") : "";
  const section = guide.slice(guide.indexOf("## Complete example"));
  const example: unknown = JSON.parse(
    /```json\n([\s\S]*?)\n```/.exec(section)?.[1] ?? "null",
  );
  const validate = new Ajv({ allErrors: true }).compile(
    haveGuide ? JSON.parse(readFileSync(jsonSchemaPath, "utf8")) : {},
  );

  it("passes the Zod schema", () => {
    expect(Recipe.safeParse(example).error?.issues).toBeUndefined();
  });

  it("passes the JSON schema", () => {
    expect(validate(example) ? null : validate.errors).toBeNull();
  });

  it("both schemas accept every seed recipe and reject a rating on an uncooked recipe", () => {
    for (const r of loadSeed().recipes) {
      expect(validate(r) ? null : validate.errors).toBeNull();
    }
    const broken = { ...(example as object), cooked: false, rating: 3 };
    expect(validate(broken)).toBe(false);
    expect(Recipe.safeParse(broken).success).toBe(false);
  });
});
