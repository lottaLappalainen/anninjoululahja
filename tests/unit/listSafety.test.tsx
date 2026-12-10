import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { RecipeBrowser } from "@/features/list/RecipeBrowser";
import { toListItem } from "@/lib/listItem";
import { makeRecipe } from "./fixtures";

/*
 * The filter sheet is downloaded on first use. On a weak connection that download can
 * fail; the list must stay on screen with a message, not turn into the error page.
 */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
// The download of the sheet's code fails.
vi.mock("@/features/list/FilterSheet", () => {
  throw new TypeError("Failed to fetch dynamically imported module");
});

afterEach(cleanup);

describe("filter sheet download fails", () => {
  it("keeps the list and says what happened", async () => {
    render(
      <ToastProvider>
        <RecipeBrowser
          items={[makeRecipe({ title: "Proteiinipuuro" })].map(toListItem)}
        />
      </ToastProvider>,
    );
    const open = screen.getByRole("button", { name: /Suodattimet/ });
    fireEvent.pointerDown(open);
    fireEvent.click(open);

    expect(await screen.findByText(/Suodattimia ei saatu auki/)).toBeTruthy();
    expect(screen.getByText("Proteiinipuuro")).toBeTruthy();
  });
});
