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
    fireEvent.click(within(chips).getByRole("button", { name: "Kokeiltu" }));
    expect(screen.getByText("1 resepti")).toBeDefined();
    expect(screen.getByText("Kana-pestopasta")).toBeDefined();
    expect(window.location.search).toBe("?tried=yes");
  });

  test("Kokeiltu and Ei vielä kokeiltu exclude each other", () => {
    renderBrowser();
    const chips = screen.getByRole("group", { name: "Pikasuodattimet" });
    const tried = within(chips).getByRole("button", { name: "Kokeiltu" });
    const notTried = within(chips).getByRole("button", {
      name: "Ei vielä kokeiltu",
    });
    fireEvent.click(tried);
    fireEvent.click(notTried);
    expect(tried.getAttribute("aria-pressed")).toBe("false");
    expect(notTried.getAttribute("aria-pressed")).toBe("true");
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
