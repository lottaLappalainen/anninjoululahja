import type { z } from "zod";
import { applyMutationsTo, type Mutation, type MutationError } from "./mutations";
import { emptyDocument, RecipesDocument, type Recipe } from "./schema";
import type { Storage, VersionInfo } from "./storage/types";

/**
 * Reading and saving the recipes document, independent of Next.js so that
 * scripts (seed, import, restore) and tests can use it. lib/recipes.ts adds caching on top.
 */

/** How many saved versions to keep. Older ones are deleted after each save. */
export const KEEP_VERSIONS = 50;

export type CommitResult =
  | { ok: true; doc: RecipesDocument; recipe: Recipe | null; version: VersionInfo }
  | { ok: false; error: MutationError }
  | { ok: false; error: "invalid"; issues: z.core.$ZodIssue[] };

/**
 * The newest saved document, or an empty one if nothing has been saved yet.
 * A newest version that fails validation throws instead of being treated as empty,
 * so a broken file can never lead to saving over all recipes.
 */
export async function readLatestDocument(storage: Storage): Promise<RecipesDocument> {
  const [latest] = await storage.listVersions();
  if (!latest) return emptyDocument(new Date().toISOString());
  return RecipesDocument.parse(JSON.parse(await storage.readVersion(latest.name)));
}

/**
 * Read latest → apply mutations → validate the whole document → write a new version → prune.
 * `build` receives the latest document and returns the mutations to apply, all saved as one version.
 * Saves in this process run one at a time.
 */
export function commit(
  storage: Storage,
  build: Mutation[] | ((doc: RecipesDocument) => Mutation[]),
  now: () => string = () => new Date().toISOString(),
): Promise<CommitResult> {
  return serialize(async () => {
    const doc = await readLatestDocument(storage);
    const mutations = typeof build === "function" ? build(doc) : build;
    const applied = applyMutationsTo(doc, mutations, now());
    if (!applied.ok) return applied;
    const saved = await saveDocument(storage, applied.doc);
    return saved.ok ? { ...saved, recipe: applied.recipe } : saved;
  });
}

/** Validates and saves a whole document as the newest version (used by seed and restore). */
export function writeDocument(storage: Storage, doc: unknown): Promise<CommitResult> {
  return serialize(async () => {
    const saved = await saveDocument(storage, doc);
    return saved.ok ? { ...saved, recipe: null } : saved;
  });
}

async function saveDocument(storage: Storage, candidate: unknown) {
  const parsed = RecipesDocument.safeParse(candidate);
  if (!parsed.success) return { ok: false as const, error: "invalid" as const, issues: parsed.error.issues };
  const version = await storage.writeVersion(JSON.stringify(parsed.data));
  await pruneVersions(storage);
  return { ok: true as const, doc: parsed.data, version };
}

/** Deletes all but the newest KEEP_VERSIONS versions. */
export async function pruneVersions(storage: Storage, keep = KEEP_VERSIONS): Promise<number> {
  const old = (await storage.listVersions()).slice(keep);
  await storage.deleteVersions(old.map((v) => v.name));
  return old.length;
}

let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}
