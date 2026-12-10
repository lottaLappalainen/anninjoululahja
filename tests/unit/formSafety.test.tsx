import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { makeRecipe } from "./fixtures";

/*
 * The editor must only save from the Tallenna button: Enter (the iPhone keyboard's
 * "seuraava") moves on to the next field, and a failed save's "Yritä uudelleen" toast
 * goes away once the form has left the screen.
 */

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

const { RecipeForm } = await import("@/features/editor/RecipeForm");

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.clear();
  sessionStorage.clear();
  mocks.saveRecipe.mockReset();
  mocks.deleteRecipe.mockReset();
  Object.values(mocks.router).forEach((f) => f.mockReset());
});
afterEach(cleanup);

describe("Enter in the editor", () => {
  it("moves to the next field instead of saving", () => {
    render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    const title = screen.getByLabelText("Nimi");
    fireEvent.change(title, { target: { value: "Tofucurry" } });
    title.focus();

    // fireEvent returns false when the default action (submitting) was prevented.
    expect(fireEvent.keyDown(title, { key: "Enter" })).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText("Valmistusaika"));
    expect(mocks.saveRecipe).not.toHaveBeenCalled();
  });

  it("leaves Enter alone in a textarea, so it still makes a new line", () => {
    render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    const notes = screen.getByLabelText(/Muistiinpanot/);
    expect(fireEvent.keyDown(notes, { key: "Enter" })).toBe(true);
  });

  it("leaves the ingredient row's own Enter handling (add a row) in place", async () => {
    render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    fireEvent.change(screen.getByLabelText("Aines, rivi 1"), {
      target: { value: "tofua" },
    });
    fireEvent.keyDown(screen.getByLabelText("Aines, rivi 1"), {
      key: "Enter",
    });
    expect(await screen.findByLabelText("Aines, rivi 2")).toBeTruthy();
  });
});

describe("retry after a failed save", () => {
  it("closes the retry toast when the form leaves the screen", async () => {
    mocks.saveRecipe.mockRejectedValue(new TypeError("Failed to fetch"));
    const recipe = makeRecipe();
    const { rerender } = render(
      <ToastProvider>
        <RecipeForm recipe={recipe} />
      </ToastProvider>,
    );
    fireEvent.change(screen.getByLabelText("Nimi"), {
      target: { value: "Muutettu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
    await screen.findByRole("button", { name: "Yritä uudelleen" });

    // She discards the changes and goes elsewhere: the form unmounts, the toasts stay.
    rerender(<ToastProvider>{null}</ToastProvider>);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Yritä uudelleen" }),
      ).toBeNull(),
    );
    expect(mocks.saveRecipe).toHaveBeenCalledTimes(1);
  });
});

describe("Enter in the ingredient sheet", () => {
  it("moves to the sheet's next field, not to the form behind it", async () => {
    render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Tuotteet ja muut valinnat/ }),
    );
    const name = await screen.findByLabelText("Tuotteen nimi");
    name.focus();
    expect(fireEvent.keyDown(name, { key: "Enter" })).toBe(false);
    expect(document.activeElement).toBe(screen.getByLabelText(/^Linkki/));
  });
});

describe("a new recipe's id in the draft", () => {
  it("is stored as the save goes out, and reused after a reload", async () => {
    mocks.saveRecipe.mockRejectedValue(new TypeError("Failed to fetch"));
    const first = render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    fireEvent.change(screen.getByLabelText("Nimi"), {
      target: { value: "Kaurapuuro" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
    await screen.findByRole("button", { name: "Yritä uudelleen" });
    const sentId = mocks.saveRecipe.mock.calls[0]![0].id as string;
    const stored = JSON.parse(localStorage.getItem("reseptit:luonnos:uusi")!);
    expect(stored.newId).toBe(sentId);

    // The answer was lost but the save went through; she reloads and keeps the draft.
    first.unmount();
    mocks.saveRecipe.mockReset();
    mocks.saveRecipe.mockResolvedValue({
      ok: true,
      recipe: makeRecipe({ id: sentId }),
    });
    render(
      <ToastProvider>
        <RecipeForm recipe={null} />
      </ToastProvider>,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Jatka luonnosta" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));
    await waitFor(() => expect(mocks.saveRecipe).toHaveBeenCalled());
    expect(mocks.saveRecipe.mock.calls[0]![0].id).toBe(sentId);
  });
});

describe("deleting a recipe opened from the list", () => {
  it("steps back past the deleted recipe's page to the list", async () => {
    mocks.deleteRecipe.mockResolvedValue({ ok: true, recipe: null });
    const go = vi.spyOn(window.history, "go").mockImplementation(() => {});
    const recipe = makeRecipe();
    sessionStorage.setItem("reseptit:avattu-listalta", recipe.id);
    sessionStorage.setItem("reseptit:muokkaus-reseptista", recipe.id);
    render(
      <ToastProvider>
        <RecipeForm recipe={recipe} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Poista resepti" }));
    fireEvent.click(await screen.findByRole("button", { name: "Poista" }));
    await waitFor(() => expect(go).toHaveBeenCalledWith(-2));
    expect(mocks.router.replace).not.toHaveBeenCalled();
    go.mockRestore();
  });

  it("goes to the list as before when the editor wasn't opened from the recipe page", async () => {
    mocks.deleteRecipe.mockResolvedValue({ ok: true, recipe: null });
    render(
      <ToastProvider>
        <RecipeForm recipe={makeRecipe()} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Poista resepti" }));
    fireEvent.click(await screen.findByRole("button", { name: "Poista" }));
    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith("/"));
  });
});
