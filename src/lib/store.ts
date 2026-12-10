import type { z } from "zod";
import {
  applyMutationsTo,
  type Mutation,
  type MutationError,
} from "./mutations";
import { photosNoLongerUsed } from "./photo";
import { emptyDocument, RecipesDocument, type Recipe } from "./schema";
import type { Storage, VersionInfo } from "./storage/types";

/**
 * Reading and saving the recipes document, independent of Next.js so that
 * scripts (seed, import, restore) and tests can use it. lib/recipes.ts adds caching on top.
 */

/** How many saved versions to keep. Older ones are deleted after each save. */
export const KEEP_VERSIONS = 50;

/**
 * Largest allowed saved document. Real recipes are a few kilobytes each, so this leaves
 * room for hundreds of them while keeping 50 versions from filling the Blob store.
 */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

export type CommitResult =
  | {
      ok: true;
      doc: RecipesDocument;
      recipe: Recipe | null;
      version: VersionInfo;
      /**
       * Photos no recipe uses after this save, worked out from the document the save
       * read and the one it wrote (so never from a cached copy). Empty for whole-document
       * writes (seed, restore), which never delete photos.
       */
      unusedPhotos: string[];
    }
  | { ok: false; error: MutationError }
  | { ok: false; error: "invalid"; issues: z.core.$ZodIssue[] }
  | { ok: false; error: "too_large"; bytes: number };

/**
 * Brings a stored document up to the current format before it is validated.
 * Every read of a saved version goes through here (reading the latest, restore),
 * so when the recipe format changes, the conversion of old versions is added in this
 * one place and old backups stay restorable. Today's format is the only one so far.
 */
export function migrateDocument(raw: unknown): unknown {
  return raw;
}

/** Reads and parses one saved version, migrated to the current format (not yet validated). */
export async function readVersionData(
  storage: Storage,
  name: string,
): Promise<unknown> {
  return migrateDocument(JSON.parse(await storage.readVersion(name)));
}

/**
 * The newest saved document, or an empty one if nothing has been saved yet.
 * A newest version that fails validation throws instead of being treated as empty,
 * so a broken file can never lead to saving over all recipes.
 */
export async function readLatestDocument(
  storage: Storage,
): Promise<RecipesDocument> {
  const [latest] = await storage.listVersions();
  if (!latest) return emptyDocument(new Date().toISOString());
  return RecipesDocument.parse(await readVersionData(storage, latest.name));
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
    return saved.ok
      ? {
          ...saved,
          recipe: applied.recipe,
          unusedPhotos: photosNoLongerUsed(doc, saved.doc),
        }
      : saved;
  });
}

/** Validates and saves a whole document as the newest version (used by seed and restore). */
export function writeDocument(
  storage: Storage,
  doc: unknown,
): Promise<CommitResult> {
  return serialize(async () => {
    const saved = await saveDocument(storage, doc);
    return saved.ok ? { ...saved, recipe: null, unusedPhotos: [] } : saved;
  });
}

async function saveDocument(storage: Storage, candidate: unknown) {
  const parsed = RecipesDocument.safeParse(candidate);
  if (!parsed.success)
    return {
      ok: false as const,
      error: "invalid" as const,
      issues: parsed.error.issues,
    };
  const json = JSON.stringify(parsed.data);
  const bytes = Buffer.byteLength(json);
  if (bytes > MAX_DOCUMENT_BYTES)
    return { ok: false as const, error: "too_large" as const, bytes };
  const version = await storage.writeVersion(json);
  // The save is done once the version is written. Pruning is housekeeping: if it fails,
  // the next save prunes again, and the save must not be reported as failed (the browser
  // would show an error and the cache would not be refreshed for a change that was saved).
  try {
    await pruneVersions(storage);
  } catch (e) {
    console.error("Vanhojen versioiden poisto epäonnistui", e);
  }
  return { ok: true as const, doc: parsed.data, version };
}

/** Days for which the last version of each day is kept, even beyond KEEP_VERSIONS. */
export const KEEP_DAILY_DAYS = 30;

/**
 * Which versions pruning deletes. Kept: the newest `keep` versions, plus the last version
 * of each day (UTC) of the past `days` days. So a burst of saves can only push out
 * that day's history: earlier days can always be restored.
 */
export function versionsToPrune(
  newestFirst: VersionInfo[],
  now: Date,
  keep = KEEP_VERSIONS,
  days = KEEP_DAILY_DAYS,
): VersionInfo[] {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  const seenDays = new Set<string>();
  return newestFirst.filter((v, i) => {
    const day = v.uploadedAt.toISOString().slice(0, 10);
    const lastOfDay = !seenDays.has(day);
    seenDays.add(day);
    if (i < keep) return false;
    return !(lastOfDay && v.uploadedAt.getTime() >= cutoff);
  });
}

/** Deletes the versions versionsToPrune picks. */
export async function pruneVersions(
  storage: Storage,
  keep = KEEP_VERSIONS,
  now = new Date(),
): Promise<number> {
  const old = versionsToPrune(await storage.listVersions(), now, keep);
  await storage.deleteVersions(old.map((v) => v.name));
  return old.length;
}

/**
 * Saves an older version again as the newest one (npm run restore). Nothing is lost:
 * the versions in between stay in the history until normal pruning.
 */
export async function restoreVersion(
  storage: Storage,
  name: string,
  now: () => string = () => new Date().toISOString(),
): Promise<CommitResult> {
  const old = await readVersionData(storage, name);
  const doc =
    typeof old === "object" && old !== null
      ? { ...old, updatedAt: now() }
      : old;
  return writeDocument(storage, doc);
}

let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}
