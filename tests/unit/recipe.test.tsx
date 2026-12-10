import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ToastProvider } from "@/components/ui";
import { PriceFact } from "@/features/recipe/PriceFact";
import { NoInstructions, Source } from "@/features/recipe/RecipeView";
import { ShoppingList } from "@/features/recipe/ShoppingList";
import { Steps } from "@/features/recipe/Steps";
import {
  formatMinutes,
  hasStoreData,
  productText,
  recipeFacts,
  shoppingView,
} from "@/lib/recipeView";
import type { Ingredient } from "@/lib/schema";
import { loadSeed, makeRecipe, product } from "./fixtures";

const ingredient = (
  id: string,
  name: string,
  K: number | null,
  S: number | null,
  staple = false,
): Ingredient => ({
  id,
  amount: "1 pkt",
  name,
  staple,
  products: {
    K:
      K === null
        ? null
        : { ...product(K), name: `K ${name}`, url: "https://www.k-ruoka.fi/x" },
    S: S === null ? null : { ...product(S, "2026-11-20"), name: `S ${name}` },
  },
});

const recipe = makeRecipe({
  ingredients: [
    ingredient("tofu", "tofua", 2.49, 2.29),
    ingredient("riisi", "riisiä", 1.2, null),
    ingredient("suola", "suolaa", null, null, true),
  ],
});

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("facts row", () => {
  it("shows only the values that exist", () => {
    expect(
      recipeFacts({
        totalTimeMin: 90,
        servings: 1,
        proteinPerServingG: 31.6,
        carbsPerServingG: null,
        nutritionEstimated: true,
      }),
    ).toEqual([
      { value: "1 h 30 min" },
      { value: "1 annos" },
      { value: "n. 32 g", label: "proteiinia / annos" },
    ]);
    expect(
      recipeFacts({
        totalTimeMin: null,
        servings: null,
        proteinPerServingG: null,
        carbsPerServingG: 40,
        nutritionEstimated: false,
      }),
    ).toEqual([{ value: "40 g", label: "hiilihydraatteja / annos" }]);
  });

  it("formats minutes", () => {
    expect(formatMinutes(25)).toBe("25 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(135)).toBe("2 h 15 min");
  });
});

describe("shopping view", () => {
  it("splits staples, sums the store's products and counts what is missing", () => {
    const k = shoppingView(recipe, "K");
    expect(k.rows.map((r) => r.product?.name ?? null)).toEqual([
      "K tofua",
      "K riisiä",
    ]);
    expect(k.staples.map((r) => r.name)).toEqual(["suolaa"]);
    expect(k).toMatchObject({
      estimate: 4,
      overridden: false,
      missing: 0,
      checkedAt: "2026-12-04",
    });

    const s = shoppingView(recipe, "S");
    expect(s.rows.map((r) => r.product?.name ?? null)).toEqual([
      "S tofua",
      null,
    ]);
    expect(s).toMatchObject({
      estimate: 2,
      missing: 1,
      checkedAt: "2026-11-20",
    });
  });

  it("uses the manual override", () => {
    const view = shoppingView(
      { ...recipe, priceOverrideEur: { K: 14.4, S: null } },
      "K",
    );
    expect(view).toMatchObject({ estimate: 14, overridden: true });
  });

  it("knows when a recipe has no store data at all", () => {
    expect(hasStoreData(recipe)).toBe(true);
    expect(
      hasStoreData(
        makeRecipe({ ingredients: [ingredient("a", "a", null, null)] }),
      ),
    ).toBe(false);
    expect(
      hasStoreData(
        makeRecipe({ ingredients: [], priceOverrideEur: { K: null, S: 5 } }),
      ),
    ).toBe(true);
  });

  it("does not repeat the package size already in the product name", () => {
    expect(
      productText({
        name: "Pirkka täysjyväspagetti 500 g",
        packageSize: "500 g",
      }),
    ).toBe("Pirkka täysjyväspagetti 500 g");
    expect(
      productText({ name: "Pirkka kaurahiutaleet", packageSize: "1 kg" }),
    ).toBe("Pirkka kaurahiutaleet · 1 kg");
    expect(productText({ name: "Tofu", packageSize: "" })).toBe("Tofu");
  });

  it("every seed recipe gives a consistent view for both stores", () => {
    for (const r of loadSeed().recipes) {
      for (const store of ["K", "S"] as const) {
        const view = shoppingView(r, store);
        expect(view.rows.length + view.staples.length).toBe(
          r.ingredients.length,
        );
        expect(view.missing).toBe(
          view.rows.filter((row) => row.product === null).length,
        );
      }
    }
  });
});

describe("price fact", () => {
  it("says when the price is only part of the cost", () => {
    render(
      <PriceFact
        estimates={{ K: 3, S: null }}
        partial={{ K: true, S: false }}
      />,
    );
    expect(screen.getByText(/kaupassa/).textContent?.replace(/\s+/g, " ")).toBe(
      "yli 3 € K-kaupassa (osa tuotteista puuttuu)",
    );
  });
});

describe("shopping list", () => {
  it("switches store, updates prices and the price fact, and remembers the choice", () => {
    render(
      <>
        <PriceFact estimates={{ K: 4, S: 2 }} />
        <ShoppingList recipe={recipe} />
      </>,
    );
    expect(screen.getByText("K tofua · 1 kpl")).toBeDefined();
    const priceFact = () =>
      screen.getByText(/kaupassa/).textContent?.replace(/\s+/g, " ");
    expect(priceFact()).toBe("n. 4 € K-kaupassa");
    expect(screen.getByText("Perustarvikkeet")).toBeDefined();
    expect(
      screen.getByRole("link", { name: /K tofua/ }).getAttribute("target"),
    ).toBe("_blank");

    fireEvent.click(screen.getByRole("radio", { name: "S-kauppa" }));
    expect(screen.getByText("S tofua · 1 kpl")).toBeDefined();
    expect(screen.getByText("Ei tuotetta valittu")).toBeDefined();
    expect(screen.getByText("Arviosta puuttuu 1 ainesosa.")).toBeDefined();
    expect(priceFact()).toBe("n. 2 € S-kaupassa");
    expect(localStorage.getItem("reseptit:kauppa")).toBe("S");
  });

  it("starts from the saved store", () => {
    localStorage.setItem("reseptit:kauppa", "S");
    render(<ShoppingList recipe={recipe} />);
    expect(
      screen
        .getByRole("radio", { name: "S-kauppa" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("shows a plain list without a store switch when there is no store data", () => {
    render(
      <ShoppingList
        recipe={makeRecipe({
          ingredients: [ingredient("kaura", "kaurahiutaleita", null, null)],
        })}
      />,
    );
    expect(screen.getByText("1 pkt kaurahiutaleita")).toBeDefined();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText("Ei tuotetta valittu")).toBeNull();
    expect(screen.queryByText(/Arvio/)).toBeNull();
  });

  it("explains a missing estimate instead of showing an empty total", () => {
    const onlyS = makeRecipe({
      ingredients: [ingredient("a", "chiaa", null, 3)],
    });
    render(<ShoppingList recipe={onlyS} />);
    expect(
      screen.getByText(/K-kaupan tuotteita ei ole vielä valittu/),
    ).toBeDefined();
    expect(screen.queryByText("Arvio yhteensä")).toBeNull();
  });
});

describe("steps", () => {
  it("tapping a step marks it done and tapping again undoes it", () => {
    render(
      <ToastProvider>
        <Steps steps={["Keitä riisi.", "Paista tofu."]} />
      </ToastProvider>,
    );
    const list = screen.getByRole("list");
    const first = within(list).getByRole("button", {
      name: /Vaihe 1:s*Keitä riisi/,
    });
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("false");
  });

  it("renders nothing without steps", () => {
    const { container } = render(<Steps steps={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("recipe without instructions", () => {
  it("links to the original page when there is one", () => {
    render(
      <NoInstructions
        source={{ name: "Valio", url: "https://www.valio.fi/reseptit/puuro/" }}
      />,
    );
    const link = screen.getByRole("link", { name: /Avaa alkuperäinen ohje/ });
    expect(link.getAttribute("href")).toBe(
      "https://www.valio.fi/reseptit/puuro/",
    );
  });

  it("points to editing when there is no link", () => {
    render(<NoInstructions source={null} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/kohdasta Muokkaa/)).toBeTruthy();
  });
});

describe("recipe source", () => {
  const valio = { name: "Valio", url: "https://www.valio.fi/reseptit/puuro/" };

  it("shows the source name and a button to the original recipe", () => {
    render(<Source source={valio} />);
    expect(screen.getByText("Lähde: Valio")).toBeTruthy();
    const link = screen.getByRole("link", {
      name: /Avaa alkuperäinen resepti/,
    });
    expect(link.getAttribute("href")).toBe(valio.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("shows only the name when the page already links to the original", () => {
    render(<Source source={valio} showLink={false} />);
    expect(screen.getByText("Lähde: Valio")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("shows only the name for an own recipe without a link", () => {
    render(<Source source={{ name: "Oma resepti", url: null }} />);
    expect(screen.getByText("Lähde: Oma resepti")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
