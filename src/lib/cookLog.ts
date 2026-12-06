import type { Rating } from "./mutations";
import type { Recipe } from "./schema";

/*
 * State of the "Merkitse kokatuksi" button and the stars on the recipe page.
 *
 * `confirmed` is what the server last saved; `pending` are the user's taps that are
 * queued or being saved. What the screen shows is the pending changes applied on top of
 * the confirmed state, so every tap is visible at once. When a save fails, the pending
 * changes are dropped and the screen falls back to the confirmed state.
 */

export type CookState = { cooked: boolean; rating: Rating | null };

export type CookChange =
  | { type: "cooked"; cooked: boolean }
  | { type: "rating"; rating: Rating | null };

export type CookLog = {
  confirmed: CookState;
  pending: { id: number; change: CookChange }[];
};

export type CookLogAction =
  | { type: "queued"; id: number; change: CookChange }
  | { type: "saved"; id: number; state: CookState | null }
  | { type: "failed" }
  /** Fresh data from the server (e.g. after the page was refreshed). */
  | { type: "serverState"; state: CookState };

/** The schema allows only whole stars 1–5, so the rating can be narrowed safely. */
export function cookStateOf(
  recipe: Pick<Recipe, "cooked" | "rating">,
): CookState {
  return { cooked: recipe.cooked, rating: recipe.rating as Rating | null };
}

/** Same rules as the server: unmarking cooked clears the rating; only cooked recipes are rated. */
export function applyChange(state: CookState, change: CookChange): CookState {
  if (change.type === "cooked") {
    return {
      cooked: change.cooked,
      rating: change.cooked ? state.rating : null,
    };
  }
  if (change.rating !== null && !state.cooked) return state;
  return { ...state, rating: change.rating };
}

export function shownState(log: CookLog): CookState {
  return log.pending.reduce((s, p) => applyChange(s, p.change), log.confirmed);
}

export function initCookLog(state: CookState): CookLog {
  return { confirmed: state, pending: [] };
}

export function cookLogReducer(log: CookLog, action: CookLogAction): CookLog {
  switch (action.type) {
    case "queued":
      return {
        ...log,
        pending: [...log.pending, { id: action.id, change: action.change }],
      };
    case "saved":
      return {
        confirmed: action.state ?? log.confirmed,
        pending: log.pending.filter((p) => p.id !== action.id),
      };
    case "failed":
      return { ...log, pending: [] };
    case "serverState":
      // While taps are being saved, their own results are newer than the page data.
      return log.pending.length > 0 ? log : { ...log, confirmed: action.state };
  }
}

/**
 * The changes that take `from` to `to`, in an order the server accepts
 * (mark cooked before rating). Used by "Yritä uudelleen" to redo what failed.
 */
export function changesBetween(from: CookState, to: CookState): CookChange[] {
  const changes: CookChange[] = [];
  if (from.cooked !== to.cooked) {
    changes.push({ type: "cooked", cooked: to.cooked });
  }
  const afterCooked = to.cooked ? from.rating : null;
  if (to.cooked && afterCooked !== to.rating) {
    changes.push({ type: "rating", rating: to.rating });
  }
  return changes;
}
