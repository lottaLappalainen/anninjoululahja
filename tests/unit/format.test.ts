import { describe, expect, it } from "vitest";
import { formatApproxEur, formatDate, formatEur, parseDecimal } from "@/lib/format";
import { newRecipeId, slugify } from "@/lib/ids";

const nb = (s: string) => s.replace(/[  ]/g, " ");

describe("format", () => {
  it("formats euros the Finnish way", () => {
    expect(nb(formatEur(3.49))).toBe("3,49 €");
    expect(nb(formatEur(12))).toBe("12,00 €");
  });

  it("formats rounded estimates", () => {
    expect(nb(formatApproxEur(14.2))).toBe("n. 14 €");
    expect(nb(formatApproxEur(14.5))).toBe("n. 15 €");
  });

  it("formats dates as d.m.yyyy without time zone shifts", () => {
    expect(formatDate("2026-12-04")).toBe("4.12.2026");
    expect(formatDate("2026-01-09")).toBe("9.1.2026");
  });
});

describe("parseDecimal", () => {
  it.each([
    ["3,49", 3.49],
    ["3.49", 3.49],
    [" 12 ", 12],
    ["1 234,5", 1234.5],
    [",5", 0.5],
    ["0", 0],
  ])("%s → %s", (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it.each(["", "  ", "abc", "3,4,9", "3.4.9", "1e3", "€"])("%j → null", (input) => {
    expect(parseDecimal(input)).toBeNull();
  });
});

describe("ids", () => {
  it("slugifies Finnish titles", () => {
    expect(slugify("Kana-pestopasta")).toBe("kana-pestopasta");
    expect(slugify("Äidin  Öljy-Åland!")).toBe("aidin-oljy-aland");
    expect(slugify("Crème brûlée")).toBe("creme-brulee");
    expect(slugify("!!!")).toBe("resepti");
  });

  it("makes ids that match the schema pattern", () => {
    expect(newRecipeId("Kana-pestopasta")).toMatch(/^kana-pestopasta-[a-z0-9]{4}$/);
    expect(newRecipeId("x".repeat(200)).length).toBeLessThanOrEqual(140);
  });
});
