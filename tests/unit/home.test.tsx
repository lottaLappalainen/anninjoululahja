import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { RecipeBrowser } from "@/features/list/RecipeBrowser";
import { DEFAULT_FILTERS } from "@/lib/filters";
import { toListItem } from "@/lib/listItem";
import { makeRecipe } from "./fixtures";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const items = [
  makeRecipe({
    id: "puuro-aaaa",
    title: "Proteiinipuuro",
    vegan: true,
    mealTypes: ["aamupala"],
  }),
  makeRecipe({
    id: "kanapasta-bbbb",
    title: "Kana-pestopasta",
    cooked: true,
    rating: 5,
    createdAt: "2026-11-30T10:00:00Z",
  }),
].map(toListItem);

const renderBrowser = (list = items) =>
  render(
    <ToastProvider>
      <RecipeBrowser items={list} />
    </ToastProvider>,
  );

/** Opens a dropdown (Radix opens on keyboard or pointer, not on click) and picks an option. */
const choose = (trigger: RegExp, option: string) => {
  fireEvent.keyDown(screen.getByRole("button", { name: trigger }), {
    key: "Enter",
  });
  fireEvent.click(screen.getByRole("menuitemradio", { name: option }));
};

beforeEach(() => {
  window.history.replaceState(null, "", "/");
});

afterEach(cleanup);

describe("recipe list", () => {
  test("shows the title, the count and every recipe", () => {
    renderBrowser();
    expect(
      screen.getByRole("heading", { level: 1, name: "Reseptit" }),
    ).toBeDefined();
    expect(screen.getByText("2 reseptiä")).toBeDefined();
    expect(
      screen.getByRole("link", { name: /Proteiinipuuro/ }).getAttribute("href"),
    ).toBe("/resepti/puuro-aaaa");
    expect(screen.getByRole("img", { name: "5/5 tähteä" })).toBeDefined();
  });

  test("searching narrows the list and is written to the URL", () => {
    renderBrowser();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "puuro" },
    });
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.queryByText("Kana-pestopasta")).toBeNull();
    expect(window.location.search).toBe("?q=puuro");
  });

  test("a quick filter chip filters and shows in the URL", () => {
    renderBrowser();
    const chips = screen.getByRole("group", { name: "Pikasuodattimet" });
    fireEvent.click(within(chips).getByRole("button", { name: "Vegaaninen" }));
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.getByText("Proteiinipuuro")).toBeDefined();
    expect(window.location.search).toBe("?vegan=1");
  });

  test("the Kokeiltu menu has one choice: Kaikki, Kokeiltu or Kokeilematta", () => {
    renderBrowser();
    choose(/^Kokeiltu:/, "Kokeiltu");
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.getByText("Kana-pestopasta")).toBeDefined();
    expect(window.location.search).toBe("?tried=yes");

    choose(/^Kokeiltu:/, "Kokeilematta");
    expect(screen.getByText("Proteiinipuuro")).toBeDefined();
    expect(screen.queryByText("Kana-pestopasta")).toBeNull();
    expect(window.location.search).toBe("?tried=no");

    choose(/^Kokeiltu:/, "Kaikki");
    expect(screen.getByText("2 reseptiä")).toBeDefined();
    expect(window.location.search).toBe("");
  });

  test("the Treeni menu filters by timing and its button shows the choice", () => {
    renderBrowser([
      ...items,
      toListItem(
        makeRecipe({
          id: "pannari-cccc",
          title: "Pannarit",
          preWorkoutMin: 60,
          proteinPerServingG: 12,
        }),
      ),
    ]);
    choose(/^Treeni:/, "1 h ennen");
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.getByText("Pannarit")).toBeDefined();
    expect(window.location.search).toBe("?pw=60");
    expect(
      screen.getByRole("button", { name: "Treeni: 1 h ennen" }).textContent,
    ).toContain("1 h ennen");

    // The fixtures have 20 g protein per serving, the pancakes 12 g.
    choose(/^Treeni:/, "Treenin jälkeen");
    expect(screen.getByText("2 reseptiä")).toBeDefined();
    expect(screen.queryByText("Pannarit")).toBeNull();
  });

  test("the sort menu changes the order", () => {
    renderBrowser();
    choose(/^Järjestys:/, "Parhaiksi arvioidut");
    expect(window.location.search).toBe("?sort=rating");
    expect(
      screen.getByRole("button", { name: "Järjestys: Parhaiksi arvioidut" }),
    ).toBeDefined();
  });

  test("no matches offers to clear everything", () => {
    renderBrowser();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "tofu" },
    });
    expect(screen.getByText("Ei osumia")).toBeDefined();
    fireEvent.click(
      screen.getByRole("button", { name: "Tyhjennä haku ja suodattimet" }),
    );
    expect(screen.getByText("2 reseptiä")).toBeDefined();
    expect(window.location.search).toBe("");
  });

  test("an empty collection invites adding the first recipe", () => {
    renderBrowser([]);
    expect(screen.getByText("Ei vielä reseptejä")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: /Lisää ensimmäinen resepti/ })
        .getAttribute("href"),
    ).toBe("/uusi");
  });

  test("starts from filters given by the URL", () => {
    render(
      <ToastProvider>
        <RecipeBrowser
          items={items}
          initialFilters={{ ...DEFAULT_FILTERS, vegan: true }}
        />
      </ToastProvider>,
    );
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.getByText("Proteiinipuuro")).toBeDefined();
  });

  test("the loading fallback never rewrites the URL", () => {
    window.history.replaceState(null, "", "/?vegan=1");
    render(
      <ToastProvider>
        <RecipeBrowser items={items} syncUrl={false} />
      </ToastProvider>,
    );
    expect(window.location.search).toBe("?vegan=1");
  });
});

describe("filter sheet", () => {
  test("loads on first tap and opens with the live result count", async () => {
    renderBrowser();
    const open = screen.getByRole("button", { name: /Suodattimet/ });
    fireEvent.pointerDown(open);
    fireEvent.click(open);
    expect(
      await screen.findByRole("button", { name: "Näytä 2 reseptiä" }),
    ).toBeTruthy();
  });
});
