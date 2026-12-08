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
  applyChange,
  changesBetween,
  cookLogReducer,
  initCookLog,
  shownState,
  type CookState,
} from "@/lib/cookLog";
import type { SaveResult } from "@/lib/guardedSave";
import { applyMutationTo, type Mutation } from "@/lib/mutations";
import type { RecipesDocument } from "@/lib/schema";
import { createWriteQueue } from "@/lib/writeQueue";
import { makeRecipe } from "./fixtures";

// The server actions are replaced with a fake server that applies the real mutations.
const server = vi.hoisted(() => ({
  doc: null as unknown as RecipesDocument,
  calls: [] as Array<{ type: string; value: unknown }>,
  failNext: 0,
  throwNext: 0,
  /** Resolves pending saves; null = answer immediately. */
  gate: null as Promise<void> | null,
}));

vi.mock("@/actions/recipes", () => {
  const run = async (m: Mutation): Promise<SaveResult> => {
    if (server.gate) await server.gate;
    if (server.throwNext > 0) {
      server.throwNext--;
      throw new TypeError("Failed to fetch");
    }
    if (server.failNext > 0) {
      server.failNext--;
      return { ok: false, error: "failed", message: "Tallennus epäonnistui." };
    }
    const result = applyMutationTo(server.doc, m, "2026-12-06T12:00:00Z");
    if (!result.ok)
      return { ok: false, error: result.error, message: result.error };
    server.doc = result.doc;
    return { ok: true, recipe: result.recipe };
  };
  return {
    setCooked: (id: string, cooked: boolean) => {
      server.calls.push({ type: "cooked", value: cooked });
      return run({ type: "setCooked", id, cooked });
    },
    setRating: (id: string, rating: 1 | 2 | 3 | 4 | 5 | null) => {
      server.calls.push({ type: "rating", value: rating });
      return run({ type: "setRating", id, rating });
    },
  };
});

const { CookedPanel } = await import("@/features/recipe/CookedPanel");

const notCooked: CookState = { cooked: false, rating: null };

describe("cook log state", () => {
  it("applies the same rules as the server", () => {
    expect(applyChange(notCooked, { type: "rating", rating: 4 })).toEqual(
      notCooked,
    );
    const cooked = applyChange(notCooked, { type: "cooked", cooked: true });
    const rated = applyChange(cooked, { type: "rating", rating: 4 });
    expect(rated).toEqual({ cooked: true, rating: 4 });
    expect(applyChange(rated, { type: "cooked", cooked: false })).toEqual(
      notCooked,
    );
  });

  it("shows pending changes on top of the saved state and drops them on failure", () => {
    let log = initCookLog(notCooked);
    log = cookLogReducer(log, {
      type: "queued",
      id: 1,
      change: { type: "cooked", cooked: true },
    });
    log = cookLogReducer(log, {
      type: "queued",
      id: 2,
      change: { type: "rating", rating: 5 },
    });
    expect(shownState(log)).toEqual({ cooked: true, rating: 5 });

    log = cookLogReducer(log, {
      type: "saved",
      id: 1,
      state: { cooked: true, rating: null },
    });
    expect(log.confirmed).toEqual({ cooked: true, rating: null });
    expect(shownState(log)).toEqual({ cooked: true, rating: 5 });

    log = cookLogReducer(log, { type: "failed" });
    expect(shownState(log)).toEqual({ cooked: true, rating: null });
  });

  it("finds the changes needed to redo a failed save", () => {
    expect(changesBetween(notCooked, { cooked: true, rating: 3 })).toEqual([
      { type: "cooked", cooked: true },
      { type: "rating", rating: 3 },
    ]);
    expect(changesBetween({ cooked: true, rating: 3 }, notCooked)).toEqual([
      { type: "cooked", cooked: false },
    ]);
    expect(
      changesBetween({ cooked: true, rating: 3 }, { cooked: true, rating: 3 }),
    ).toEqual([]);
    expect(
      changesBetween(
        { cooked: true, rating: 3 },
        { cooked: true, rating: null },
      ),
    ).toEqual([{ type: "rating", rating: null }]);
  });
});

describe("write queue", () => {
  it("runs writes one at a time in order and can drop the waiting ones", async () => {
    const queue = createWriteQueue();
    const log: string[] = [];
    let release!: () => void;
    const blocked = new Promise<void>((r) => (release = r));

    queue.enqueue(async () => {
      log.push("a start");
      await blocked;
      log.push("a end");
    });
    queue.enqueue(async () => {
      log.push("b");
    });
    queue.enqueue(async () => {
      log.push("c");
    });
    expect(log).toEqual(["a start"]);
    queue.clear();
    queue.enqueue(async () => {
      log.push("d");
    });
    release();
    await queue.idle();
    expect(log).toEqual(["a start", "a end", "d"]);
  });

  it("keeps going after a task throws", async () => {
    const queue = createWriteQueue();
    const log: string[] = [];
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    queue.enqueue(async () => {
      throw new Error("x");
    });
    queue.enqueue(async () => {
      log.push("next");
    });
    await queue.idle();
    expect(log).toEqual(["next"]);
    error.mockRestore();
  });
});

describe("CookedPanel", () => {
  const id = "testiresepti-ab12";

  beforeEach(() => {
    server.doc = {
      version: 1,
      updatedAt: "2026-12-01T10:00:00Z",
      recipes: [makeRecipe({ id })],
    };
    server.calls = [];
    server.failNext = 0;
    server.throwNext = 0;
    server.gate = null;
  });
  afterEach(cleanup);

  const renderPanel = (initial: CookState = notCooked) =>
    render(
      <ToastProvider>
        <CookedPanel id={id} initial={initial} />
      </ToastProvider>,
    );

  const saved = () => {
    const r = server.doc.recipes[0]!;
    return { cooked: r.cooked, rating: r.rating };
  };

  it("shows every tap at once and ends in the right saved state after rapid taps", async () => {
    let release!: () => void;
    server.gate = new Promise<void>((r) => (release = r));
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Merkitse kokatuksi" }));
    const kokattu = screen.getByRole("button", { name: "Kokattu" });
    expect(kokattu.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: "3/5 tähteä" }));
    fireEvent.click(screen.getByRole("radio", { name: "5/5 tähteä" }));
    expect(
      screen
        .getByRole("radio", { name: "5/5 tähteä" })
        .getAttribute("aria-checked"),
    ).toBe("true");

    // Rated, so unmarking asks first.
    fireEvent.click(kokattu);
    fireEvent.click(
      await screen.findByRole("button", { name: "Poista merkintä" }),
    );
    expect(
      screen.getByRole("button", { name: "Merkitse kokatuksi" }),
    ).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();

    await act(async () => release());
    await waitFor(() => expect(server.calls).toHaveLength(4));
    expect(server.calls).toEqual([
      { type: "cooked", value: true },
      { type: "rating", value: 3 },
      { type: "rating", value: 5 },
      { type: "cooked", value: false },
    ]);
    expect(saved()).toEqual(notCooked);
    expect(
      screen.getByRole("button", { name: "Merkitse kokatuksi" }),
    ).toBeTruthy();
  });

  it("unmarks without asking when there is no rating", async () => {
    server.doc.recipes[0] = { ...server.doc.recipes[0]!, cooked: true };
    renderPanel({ cooked: true, rating: null });
    fireEvent.click(screen.getByRole("button", { name: "Kokattu" }));
    expect(screen.queryByText("Poistetaanko kokattu-merkintä?")).toBeNull();
    await waitFor(() => expect(saved()).toEqual(notCooked));
  });

  it("tapping the same star again clears the rating", async () => {
    server.doc.recipes[0] = {
      ...server.doc.recipes[0]!,
      cooked: true,
      rating: 4,
    };
    renderPanel({ cooked: true, rating: 4 });
    fireEvent.click(screen.getByRole("radio", { name: "4/5 tähteä" }));
    await waitFor(() =>
      expect(saved()).toEqual({ cooked: true, rating: null }),
    );
  });

  it("rolls back on a failed save, drops the queued taps and retries on request", async () => {
    let release!: () => void;
    server.gate = new Promise<void>((r) => (release = r));
    server.throwNext = 1;
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Merkitse kokatuksi" }));
    fireEvent.click(screen.getByRole("radio", { name: "4/5 tähteä" }));
    await act(async () => release());

    const retry = await screen.findByRole("button", {
      name: "Yritä uudelleen",
    });
    expect(
      screen.getByRole("button", { name: "Merkitse kokatuksi" }),
    ).toBeTruthy();
    // The rating was never sent: it depended on the failed save.
    expect(server.calls).toEqual([{ type: "cooked", value: true }]);
    expect(saved()).toEqual(notCooked);

    server.gate = null;
    fireEvent.click(retry);
    await waitFor(() => expect(saved()).toEqual({ cooked: true, rating: 4 }));
    expect(screen.getByRole("button", { name: "Kokattu" })).toBeTruthy();
  });

  it("takes newer server data when nothing is being saved", () => {
    const { rerender } = renderPanel();
    rerender(
      <ToastProvider>
        <CookedPanel id={id} initial={{ cooked: true, rating: 2 }} />
      </ToastProvider>,
    );
    expect(screen.getByRole("button", { name: "Kokattu" })).toBeTruthy();
    expect(
      screen
        .getByRole("radio", { name: "2/5 tähteä" })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("ignores page data while taps are still being saved", () => {
    let log = initCookLog(notCooked);
    log = cookLogReducer(log, {
      type: "queued",
      id: 1,
      change: { type: "cooked", cooked: true },
    });
    const same = cookLogReducer(log, {
      type: "serverState",
      state: { cooked: false, rating: null },
    });
    expect(same).toBe(log);
  });

  it("shows the server's message when it refuses a save", async () => {
    server.failNext = 1;
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Merkitse kokatuksi" }));
    expect(await screen.findByText("Tallennus epäonnistui.")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Merkitse kokatuksi" }),
    ).toBeTruthy();
  });
});
