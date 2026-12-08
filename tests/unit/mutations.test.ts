import { describe, expect, it } from "vitest";
import { applyMutationsTo, applyMutationTo } from "@/lib/mutations";
import { RecipesDocument } from "@/lib/schema";
import { makeDoc, makeRecipe } from "./fixtures";

const NOW = "2026-12-05T12:00:00Z";
const base = makeDoc([
  makeRecipe({ id: "puuro-aaaa", title: "Puuro", cooked: true, rating: 4 }),
  makeRecipe({ id: "keitto-bbbb", title: "Keitto" }),
]);
const inputOf = ({
  createdAt: _c,
  updatedAt: _u,
  ...rest
}: ReturnType<typeof makeRecipe>) => rest;

function ok(result: ReturnType<typeof applyMutationTo>) {
  if (!result.ok) throw new Error(result.error);
  expect(RecipesDocument.safeParse(result.doc).success).toBe(true);
  return result;
}

describe("upsertRecipe", () => {
  it("creates a recipe with a new id and timestamps", () => {
    const { id: _id, ...input } = inputOf(makeRecipe({ title: "Uusi lettu" }));
    const r = ok(
      applyMutationTo(base, { type: "upsertRecipe", recipe: input }, NOW),
    );
    expect(r.doc.recipes).toHaveLength(3);
    expect(r.recipe?.id).toMatch(/^uusi-lettu-[a-z0-9]{4}$/);
    expect(r.recipe?.createdAt).toBe(NOW);
    expect(r.doc.updatedAt).toBe(NOW);
  });

  it("creates a recipe with a given id that does not exist yet (import)", () => {
    const input = inputOf(makeRecipe({ id: "tuonti-cccc" }));
    const r = ok(
      applyMutationTo(base, { type: "upsertRecipe", recipe: input }, NOW),
    );
    expect(r.recipe?.id).toBe("tuonti-cccc");
  });

  it("updates an existing recipe in place, keeping its id and creation time", () => {
    const input = { ...inputOf(base.recipes[1]!), title: "Uusi nimi" };
    const r = ok(
      applyMutationTo(base, { type: "upsertRecipe", recipe: input }, NOW),
    );
    expect(r.doc.recipes).toHaveLength(2);
    expect(r.doc.recipes[1]).toMatchObject({
      id: "keitto-bbbb",
      title: "Uusi nimi",
      createdAt: base.recipes[1]!.createdAt,
      updatedAt: NOW,
    });
  });

  it("an edit keeps the saved cooked state and rating, whatever the form sent", () => {
    // The form was opened before she tapped "Kokattu" and gave 4 stars.
    const stale = {
      ...inputOf(base.recipes[0]!),
      cooked: false,
      rating: null,
      notes: "Uusi",
    };
    const r = ok(
      applyMutationTo(base, { type: "upsertRecipe", recipe: stale }, NOW),
    );
    expect(r.recipe).toMatchObject({ notes: "Uusi", cooked: true, rating: 4 });
  });

  it("saving the same new recipe twice (a retry) updates it instead of adding a copy", () => {
    const input = inputOf(
      makeRecipe({ id: "uusi-lettu-k3x9", title: "Uusi lettu" }),
    );
    const first = ok(
      applyMutationTo(base, { type: "upsertRecipe", recipe: input }, NOW),
    );
    const again = ok(
      applyMutationTo(first.doc, { type: "upsertRecipe", recipe: input }, NOW),
    );
    expect(
      again.doc.recipes.filter((r) => r.title === "Uusi lettu"),
    ).toHaveLength(1);
  });

  it("does not change the input document", () => {
    const copy = structuredClone(base);
    applyMutationTo(base, { type: "deleteRecipe", id: "puuro-aaaa" }, NOW);
    expect(base).toEqual(copy);
  });
});

describe("deleteRecipe", () => {
  it("removes the recipe", () => {
    const r = ok(
      applyMutationTo(base, { type: "deleteRecipe", id: "puuro-aaaa" }, NOW),
    );
    expect(r.doc.recipes.map((x) => x.id)).toEqual(["keitto-bbbb"]);
  });

  it("returns not_found for a missing id", () => {
    expect(
      applyMutationTo(base, { type: "deleteRecipe", id: "ei-ole-zzzz" }, NOW),
    ).toEqual({ ok: false, error: "not_found" });
  });
});

describe("setCooked and setRating", () => {
  it("marks cooked", () => {
    const r = ok(
      applyMutationTo(
        base,
        { type: "setCooked", id: "keitto-bbbb", cooked: true },
        NOW,
      ),
    );
    expect(r.recipe).toMatchObject({
      cooked: true,
      rating: null,
      updatedAt: NOW,
    });
  });

  it("unmarking cooked clears the rating", () => {
    const r = ok(
      applyMutationTo(
        base,
        { type: "setCooked", id: "puuro-aaaa", cooked: false },
        NOW,
      ),
    );
    expect(r.recipe).toMatchObject({ cooked: false, rating: null });
  });

  it("re-marking cooked keeps an existing rating", () => {
    const r = ok(
      applyMutationTo(
        base,
        { type: "setCooked", id: "puuro-aaaa", cooked: true },
        NOW,
      ),
    );
    expect(r.recipe?.rating).toBe(4);
  });

  it("rates and clears the rating of a cooked recipe", () => {
    expect(
      ok(
        applyMutationTo(
          base,
          { type: "setRating", id: "puuro-aaaa", rating: 5 },
          NOW,
        ),
      ).recipe?.rating,
    ).toBe(5);
    expect(
      ok(
        applyMutationTo(
          base,
          { type: "setRating", id: "puuro-aaaa", rating: null },
          NOW,
        ),
      ).recipe?.rating,
    ).toBeNull();
  });

  it("refuses to rate an uncooked recipe", () => {
    expect(
      applyMutationTo(
        base,
        { type: "setRating", id: "keitto-bbbb", rating: 3 },
        NOW,
      ),
    ).toEqual({ ok: false, error: "not_cooked" });
  });

  it("returns not_found for missing ids", () => {
    expect(
      applyMutationTo(
        base,
        { type: "setCooked", id: "x-zzzz", cooked: true },
        NOW,
      ),
    ).toEqual({ ok: false, error: "not_found" });
    expect(
      applyMutationTo(
        base,
        { type: "setRating", id: "x-zzzz", rating: 1 },
        NOW,
      ),
    ).toEqual({ ok: false, error: "not_found" });
  });

  it("rapid changes apply in order: cook, rate 3, rate 5, unmark", () => {
    const r = applyMutationsTo(
      base,
      [
        { type: "setCooked", id: "keitto-bbbb", cooked: true },
        { type: "setRating", id: "keitto-bbbb", rating: 3 },
        { type: "setRating", id: "keitto-bbbb", rating: 5 },
        { type: "setCooked", id: "keitto-bbbb", cooked: false },
      ],
      NOW,
    );
    expect(r.ok && r.doc.recipes[1]).toMatchObject({
      cooked: false,
      rating: null,
    });
  });
});
