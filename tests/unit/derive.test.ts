import { describe, expect, it } from "vitest";
import { estimatePrice, missingProducts, oldestPriceCheck } from "@/lib/derive";
import { makeRecipe, product } from "./fixtures";

const ing = (id: string, K: number | null, S: number | null, staple = false, checked = "2026-12-04") => ({
  id,
  amount: "1",
  name: id,
  staple,
  products: { K: K === null ? null : product(K, checked), S: S === null ? null : product(S, checked) },
});

describe("estimatePrice", () => {
  it("sums linked products and rounds to whole euros", () => {
    const r = makeRecipe({ ingredients: [ing("a", 1.29, 1.19), ing("b", 2.49, null), ing("c", null, 0.85)] });
    expect(estimatePrice(r, "K")).toBe(4); // 3.78
    expect(estimatePrice(r, "S")).toBe(2); // 2.04
  });

  it("uses the override when set, even with products", () => {
    const r = makeRecipe({ ingredients: [ing("a", 5, 5)], priceOverrideEur: { K: 12.4, S: null } });
    expect(estimatePrice(r, "K")).toBe(12);
    expect(estimatePrice(r, "S")).toBe(5);
  });

  it("leaves staples out", () => {
    const staple = { ...ing("suola", null, null, true) };
    const r = makeRecipe({ ingredients: [ing("a", 2, 2), staple] });
    expect(estimatePrice(r, "K")).toBe(2);
  });

  it("returns null when there are no products and no override", () => {
    expect(estimatePrice(makeRecipe({ ingredients: [ing("a", null, null)] }), "K")).toBeNull();
    expect(estimatePrice(makeRecipe(), "S")).toBeNull();
  });

  it("an override of 0 counts", () => {
    expect(estimatePrice(makeRecipe({ priceOverrideEur: { K: 0, S: null } }), "K")).toBe(0);
  });
});

describe("missingProducts and oldestPriceCheck", () => {
  const r = makeRecipe({
    ingredients: [
      ing("a", 1, null, false, "2026-12-01"),
      ing("b", null, 1),
      ing("suola", null, null, true),
      ing("c", 2, 2, false, "2026-11-20"),
    ],
  });

  it("lists non-staples without a product for the store", () => {
    expect(missingProducts(r, "K").map((i) => i.id)).toEqual(["b"]);
    expect(missingProducts(r, "S").map((i) => i.id)).toEqual(["a"]);
  });

  it("finds the oldest price check", () => {
    expect(oldestPriceCheck(r, "K")).toBe("2026-11-20");
    expect(oldestPriceCheck(makeRecipe(), "K")).toBeNull();
  });
});
