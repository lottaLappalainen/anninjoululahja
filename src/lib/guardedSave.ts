import { MutationSchema, type Mutation } from "./mutations";
import type { RateLimiter } from "./rateLimit";
import type { Recipe } from "./schema";
import type { CommitResult } from "./store";

export type SaveError =
  | "rate_limited"
  | "invalid"
  | "not_found"
  | "not_cooked"
  | "too_large"
  | "failed";

/** What a server action returns to the browser: plain data, Finnish message for the toast. */
export type SaveResult =
  | { ok: true; recipe: Recipe | null }
  | {
      ok: false;
      error: SaveError;
      message: string;
      issues?: { path: string; message: string }[];
    };

export const SAVE_MESSAGES: Record<SaveError, string> = {
  rate_limited:
    "Liian monta tallennusta peräkkäin. Odota hetki ja yritä uudelleen.",
  invalid: "Tiedoissa on jotain vialla, joten niitä ei tallennettu.",
  not_found: "Reseptiä ei löytynyt. Se on ehkä poistettu.",
  not_cooked: "Merkitse resepti ensin kokatuksi, niin voit antaa sille tähdet.",
  too_large: "Reseptikokoelma on kasvanut liian suureksi tallennettavaksi.",
  failed: "Tallennus ei onnistunut. Yritä uudelleen.",
};

const MAX_ISSUES = 20;

const fail = (
  error: SaveError,
  issues?: { path: string; message: string }[],
): SaveResult => ({
  ok: false,
  error,
  message: SAVE_MESSAGES[error],
  ...(issues ? { issues } : {}),
});

/**
 * Every write from the browser goes through here: rate limit per IP, then strict
 * validation of the untrusted input, then the save itself (which validates the whole
 * document again). Storage errors are logged on the server and never sent to the browser.
 */
export async function guardedSave(
  input: unknown,
  ip: string,
  deps: { limiter: RateLimiter; apply: (m: Mutation) => Promise<CommitResult> },
): Promise<SaveResult> {
  if (!deps.limiter.take(ip)) return fail("rate_limited");

  const parsed = MutationSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "invalid",
      parsed.error.issues
        .slice(0, MAX_ISSUES)
        .map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }

  let result: CommitResult;
  try {
    result = await deps.apply(parsed.data);
  } catch (e) {
    console.error("Tallennus epäonnistui", e);
    return fail("failed");
  }
  if (result.ok) return { ok: true, recipe: result.recipe };
  if (result.error === "invalid") {
    return fail(
      "invalid",
      result.issues
        .slice(0, MAX_ISSUES)
        .map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return fail(result.error);
}
