import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import {
  draftKey,
  emptyIngredient,
  parseDraft,
  RecipeFormSchema,
  toFormValues,
  toRecipeInput,
  type RecipeFormValues,
} from "@/lib/recipeForm";
import { RecipeInput, type Recipe } from "@/lib/schema";
import { loadSeed, makeRecipe, product } from "./fixtures";

const mocks = vi.hoisted(() => ({
  saveRecipe: vi.fn(),
  deleteRecipe: vi.fn(),
  router: { push: vi.fn(), replace: vi.fn(), back: vi.fn() },
}));
vi.mock("@/actions/recipes", () => ({
  saveRecipe: mocks.saveRecipe,
  deleteRecipe: mocks.deleteRecipe,
}));
vi.mock("next/navigation", () => ({ useRouter: () => mocks.router }));

const { findMove } = await import("@/features/editor/IngredientsEditor");
const { addTags, splitTags } = await import("@/features/editor/TagsInput");
const { RecipeForm } = await import("@/features/editor/RecipeForm");
const { markEditFromRecipe } = await import("@/features/recipe/editOrigin");

const NOW = "2026-12-06";

describe("form values ↔ recipe", () => {
  it("round-trips every seed recipe unchanged", () => {
    for (const recipe of loadSeed().recipes) {
      const { createdAt, updatedAt, ...expected } = recipe;
      void createdAt;
      void updatedAt;
      const input = toRecipeInput(toFormValues(recipe), recipe, NOW);
      expect(input).toEqual(expected);
      expect(RecipeInput.safeParse(input).success).toBe(true);
    }
  });

  it("turns empty text into null and drops empty rows and steps", () => {
    const values: RecipeFormValues = {
      ...toFormValues(null),
      title: "  Uusi  ",
      sourceName: " ",
      sourceUrl: "",
      steps: [{ text: "Sekoita." }, { text: "  " }],
      tags: [" nopea ", "", "nopea"],
    };
    const input = toRecipeInput(values, null, NOW);
    expect(input.title).toBe("Uusi");
    expect(input.source).toBeNull();
    expect(input.ingredients).toEqual([]);
    expect(input.steps).toEqual(["Sekoita."]);
    expect(input.tags).toEqual(["nopea"]);
    expect(input).not.toHaveProperty("id");
    expect(RecipeInput.safeParse(input).success).toBe(true);
  });

  it("maps products: empty → null, link optional, staple drops products", () => {
    const tofu = {
      ...emptyIngredient(),
      name: "tofua",
      products: {
        K: {
          name: "Tofu",
          url: " ",
          packageSize: "270 g",
          priceEur: 2.49,
          priceCheckedAt: null,
        },
        S: {
          name: "",
          url: "",
          packageSize: "",
          priceEur: null,
          priceCheckedAt: null,
        },
      },
    };
    const salt = {
      ...tofu,
      ingredientId: "suola",
      name: "suolaa",
      staple: true,
    };
    const input = toRecipeInput(
      { ...toFormValues(null), title: "T", ingredients: [tofu, salt] },
      null,
      NOW,
    );
    expect(input.ingredients[0]!.products).toEqual({
      K: {
        name: "Tofu",
        url: null,
        packageSize: "270 g",
        priceEur: 2.49,
        priceCheckedAt: NOW,
      },
      S: null,
    });
    expect(input.ingredients[1]!.products).toEqual({ K: null, S: null });
    expect(RecipeInput.safeParse(input).success).toBe(true);
  });

  it("keeps ingredient ids in their new order after a move", () => {
    const recipe = makeRecipe({
      ingredients: ["a", "b", "c"].map((id) => ({
        id,
        amount: "",
        name: id,
        staple: false,
        products: { K: null, S: null },
      })),
    });
    const values = toFormValues(recipe);
    const m = findMove(["a", "b", "c"], ["c", "a", "b"])!;
    expect(m).toEqual({ from: 2, to: 0 });
    const [moved] = values.ingredients.splice(m.from, 1);
    values.ingredients.splice(m.to, 0, moved!);
    expect(
      toRecipeInput(values, recipe, NOW).ingredients.map((i) => i.id),
    ).toEqual(["c", "a", "b"]);
    // A swap of neighbours can be read either way; both give the same order.
    const swap = findMove(["a", "b", "c"], ["b", "a", "c"])!;
    expect([swap.from, swap.to].sort()).toEqual([0, 1]);
    expect(findMove(["a", "b"], ["a", "b"])).toBeNull();
  });

  it("keeps fields the form doesn't edit from the recipe", () => {
    const recipe = makeRecipe({
      cooked: true,
      rating: 4,
      nutritionEstimated: true,
      image: null,
    });
    const input = toRecipeInput(toFormValues(recipe), recipe, NOW);
    expect(input).toMatchObject({
      id: recipe.id,
      cooked: true,
      rating: 4,
      nutritionEstimated: true,
    });
  });
});

describe("form validation", () => {
  const valid = (patch: Partial<RecipeFormValues>) =>
    RecipeFormSchema.safeParse({
      ...toFormValues(null),
      title: "Ok",
      ...patch,
    });
  const messages = (r: ReturnType<typeof valid>) =>
    r.success
      ? []
      : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);

  it("only needs a title", () => {
    expect(valid({}).success).toBe(true);
    expect(messages(valid({ title: "  " }))).toEqual([
      "title: Anna reseptille nimi.",
    ]);
  });

  it("asks for the ingredient name; stored products are not validated", () => {
    const row = {
      ...emptyIngredient(),
      amount: "2 dl",
      products: {
        K: { ...emptyIngredient().products.K, url: "www.k-ruoka.fi" },
        S: emptyIngredient().products.S,
      },
    };
    expect(messages(valid({ ingredients: [row] }))).toEqual([
      "ingredients.0.name: Kirjoita aines.",
    ]);
  });

  it("checks number ranges", () => {
    expect(messages(valid({ servings: 0, totalTimeMin: 2.5 }))).toEqual([
      "totalTimeMin: Kirjoita kokonaisluku.",
      "servings: Vähintään 1.",
    ]);
  });
});

describe("drafts and tags", () => {
  it("reads back a draft and ignores broken ones", () => {
    const values = { ...toFormValues(null), title: "" };
    const draft = {
      savedAt: "2026-12-06T10:00:00Z",
      baseUpdatedAt: null,
      values,
    };
    expect(parseDraft(JSON.stringify(draft))?.values).toEqual(values);
    expect(parseDraft("{")).toBeNull();
    expect(
      parseDraft(JSON.stringify({ savedAt: "x", values: { title: 3 } })),
    ).toBeNull();
    expect(draftKey(null)).toBe("reseptit:luonnos:uusi");
  });

  it("splits and adds tags without duplicates", () => {
    expect(splitTags("salaatti, nopea ,")).toEqual(["salaatti", "nopea"]);
    expect(addTags(["Nopea"], ["nopea", "kesä"])).toEqual(["Nopea", "kesä"]);
  });
});

describe("RecipeForm", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    localStorage.clear();
    sessionStorage.clear();
    mocks.saveRecipe.mockReset();
    mocks.deleteRecipe.mockReset();
    Object.values(mocks.router).forEach((f) => f.mockReset());
  });
  afterEach(cleanup);

  const renderForm = (recipe: Recipe | null) =>
    render(
      <ToastProvider>
        <RecipeForm recipe={recipe} />
      </ToastProvider>,
    );

  it("doesn't save without a title and shows the error", async () => {
    renderForm(null);
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
    expect(await screen.findByText("Anna reseptille nimi.")).toBeTruthy();
    expect(mocks.saveRecipe).not.toHaveBeenCalled();
  });

  it("saves a new recipe and goes to its page", async () => {
    mocks.saveRecipe.mockResolvedValue({
      ok: true,
      recipe: makeRecipe({ id: "kaurapuuro-ab12" }),
    });
    renderForm(null);
    fireEvent.change(screen.getByLabelText("Nimi"), {
      target: { value: "Kaurapuuro" },
    });
    fireEvent.change(screen.getByLabelText("Annoksia"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Proteiini / annos"), {
      target: { value: "12,5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aamupala" }));
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));

    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith(
        "/resepti/kaurapuuro-ab12",
      ),
    );
    const input = mocks.saveRecipe.mock.calls[0]![0];
    expect(input).toMatchObject({
      title: "Kaurapuuro",
      servings: 2,
      proteinPerServingG: 12.5,
      mealTypes: ["aamupala"],
      ingredients: [],
      steps: [],
    });
    expect(await screen.findByText("Tallennettu")).toBeTruthy();
  });

  it("keeps the input and offers a retry when saving fails", async () => {
    mocks.saveRecipe.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const recipe = makeRecipe({
      ingredients: [
        {
          id: "tofu",
          amount: "1 pkt",
          name: "tofua",
          staple: false,
          products: { K: product(2.49), S: null },
        },
      ],
    });
    renderForm(recipe);
    fireEvent.change(screen.getByLabelText("Nimi"), {
      target: { value: "Muutettu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
    const retry = await screen.findByRole("button", {
      name: "Yritä uudelleen",
    });
    expect((screen.getByLabelText("Nimi") as HTMLInputElement).value).toBe(
      "Muutettu",
    );

    mocks.saveRecipe.mockResolvedValue({ ok: true, recipe });
    sessionStorage.setItem("reseptit:muokkaus-reseptista", recipe.id);
    fireEvent.click(retry);
    await waitFor(() => expect(mocks.router.back).toHaveBeenCalled());
    expect(mocks.saveRecipe.mock.calls[1]![0]).toMatchObject({
      id: recipe.id,
      title: "Muutettu",
      ingredients: [{ id: "tofu", products: { K: { priceEur: 2.49 } } }],
    });
  });

  it("offers a saved draft back and restores it", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const first = renderForm(null);
      fireEvent.change(screen.getByLabelText("Nimi"), {
        target: { value: "Luonnos" },
      });
      act(() => vi.advanceTimersByTime(2000));
      expect(localStorage.getItem(draftKey(null))).toContain("Luonnos");
      first.unmount();
    } finally {
      vi.useRealTimers();
    }

    renderForm(null);
    fireEvent.click(
      await screen.findByRole("button", { name: "Jatka luonnosta" }),
    );
    await waitFor(() =>
      expect((screen.getByLabelText("Nimi") as HTMLInputElement).value).toBe(
        "Luonnos",
      ),
    );
    // Restoring keeps the draft until the recipe is saved.
    expect(localStorage.getItem(draftKey(null))).toContain("Luonnos");
  });

  it("asks before leaving with unsaved changes", async () => {
    renderForm(makeRecipe());
    fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
    expect(mocks.router.replace).toHaveBeenCalledWith(
      "/resepti/testiresepti-ab12",
    );

    fireEvent.change(screen.getByLabelText("Nimi"), {
      target: { value: "Muutos" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
    expect(await screen.findByText("Hylätäänkö muutokset?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hylkää" }));
    expect(mocks.router.replace).toHaveBeenCalledTimes(2);
    expect(mocks.router.push).not.toHaveBeenCalled();
  });

  it("cancel steps back to the recipe page it was opened from", () => {
    markEditFromRecipe("testiresepti-ab12");
    renderForm(makeRecipe());
    fireEvent.click(screen.getByRole("button", { name: "Peruuta" }));
    expect(mocks.router.back).toHaveBeenCalledTimes(1);
    expect(mocks.router.push).not.toHaveBeenCalled();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });

  it("deletes after confirming", async () => {
    mocks.deleteRecipe.mockResolvedValue({ ok: true, recipe: null });
    renderForm(makeRecipe());
    fireEvent.click(screen.getByRole("button", { name: "Poista resepti" }));
    fireEvent.click(await screen.findByRole("button", { name: "Poista" }));
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/"));
    expect(mocks.deleteRecipe).toHaveBeenCalledWith("testiresepti-ab12");
    expect(await screen.findByText("Resepti poistettu")).toBeTruthy();
  });
});
