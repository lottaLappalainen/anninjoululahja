import { describe, expect, it } from "vitest";
import { priceEstimate } from "@/lib/derive";
import { makeRecipe, product } from "./fixtures";

const ing = (id: string, K: number | null, S: number | null, staple = false) => ({
  id,
  amount: "1",
  name: id,
  staple,
  products: { K: K === null ? null : product(K), S: S === null ? null : product(S) },
});

describe("priceEstimate", () => {
  it("sums the S products and rounds to whole euros", () => {
    const r = makeRecipe({ ingredients: [ing("a", 9, 1.19), ing("b", null, 0.85)] });
    expect(priceEstimate(r)).toBe(2); // 2.04
  });

  it("uses the saved S estimate when set, even with products", () => {
    const r = makeRecipe({ ingredients: [ing("a", 5, 5)], priceOverrideEur: { K: null, S: 12.4 } });
    expect(priceEstimate(r)).toBe(12);
  });

  it("ignores K data", () => {
    const r = makeRecipe({ ingredients: [ing("a", 5, null)], priceOverrideEur: { K: 7, S: null } });
    expect(priceEstimate(r)).toBeNull();
  });

  it("leaves staples out", () => {
    const r = makeRecipe({ ingredients: [ing("a", null, 2), ing("suola", null, null, true)] });
    expect(priceEstimate(r)).toBe(2);
  });

  it("gives no estimate from a partial sum", () => {
    const r = makeRecipe({ ingredients: [ing("a", null, 2), ing("b", null, null)] });
    expect(priceEstimate(r)).toBeNull();
  });

  it("returns null when there is nothing to estimate from", () => {
    expect(priceEstimate(makeRecipe())).toBeNull();
    expect(priceEstimate(makeRecipe({ ingredients: [ing("suola", null, null, true)] }))).toBeNull();
  });

  it("a saved estimate of 0 counts", () => {
    expect(priceEstimate(makeRecipe({ priceOverrideEur: { K: null, S: 0 } }))).toBe(0);
  });
});
