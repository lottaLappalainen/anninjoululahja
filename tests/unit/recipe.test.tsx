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
import { IngredientList } from "@/features/recipe/IngredientList";
import { Steps } from "@/features/recipe/Steps";
import { formatMinutes, recipeFacts } from "@/lib/recipeView";
import type { Ingredient } from "@/lib/schema";
import { makeRecipe, product } from "./fixtures";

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

describe("price fact", () => {
  it("shows only the estimate", () => {
    render(<PriceFact perServing={1.73} />);
    expect(
      screen.getByText(/Hinta-arvio/).textContent?.replace(/\s+/g, " "),
    ).toBe("Hinta-arvio n. 1,70 € / annos");
  });

  it("shows nothing without an estimate", () => {
    const { container } = render(<PriceFact perServing={null} />);
    expect(container.textContent).toBe("");
  });
});

describe("ingredient list", () => {
  it("lists ingredients and staples without stores, products or prices", () => {
    render(<IngredientList ingredients={recipe.ingredients} />);
    expect(screen.getByText("1 pkt tofua")).toBeDefined();
    expect(screen.getByText("Perustarvikkeet")).toBeDefined();
    expect(screen.getByText("1 pkt suolaa")).toBeDefined();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText(/tofua ·|€/)).toBeNull();
  });

  it("renders nothing for a recipe without ingredients", () => {
    const { container } = render(<IngredientList ingredients={[]} />);
    expect(container.textContent).toBe("");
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
