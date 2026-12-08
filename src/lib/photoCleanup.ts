/**
 * Finds photos that no saved recipe uses (npm run clean-photos).
 *
 * A photo is uploaded as soon as she picks it, before the recipe is saved. If she then
 * picks another photo, cancels, or closes the app, the upload stays in Blob with nothing
 * pointing at it. Saves and deletes already remove the photo they replace; this catches
 * the rest.
 *
 * Safe by design:
 * - a photo used by ANY kept version stays, so restoring a backup keeps its photo;
 * - only photos older than the grace period go, because an unsaved draft on her phone
 *   may still point at a recent upload;
 * - if any version can't be read, nothing is deleted.
 */
import type { ImageInfo, Storage } from "./storage/types";
import { readVersionData } from "./store";

/** Drafts and backups both live for about a month; younger uploads are left alone. */
export const PHOTO_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

/** Photo URLs used by the recipes in one stored document. Tolerant of old formats. */
export function photosInDocument(doc: unknown): string[] {
  if (typeof doc !== "object" || doc === null) return [];
  const recipes = (doc as { recipes?: unknown }).recipes;
  if (!Array.isArray(recipes)) return [];
  return recipes.flatMap((r: unknown) => {
    const image = (r as { image?: unknown } | null)?.image;
    return typeof image === "string" && image !== "" ? [image] : [];
  });
}

/** Photos that no version uses and that are older than the grace period. */
export function orphanPhotos(
  images: ImageInfo[],
  used: ReadonlySet<string>,
  now: Date,
  graceMs = PHOTO_GRACE_MS,
): ImageInfo[] {
  return images.filter(
    (img) =>
      !used.has(img.url) && now.getTime() - img.uploadedAt.getTime() > graceMs,
  );
}

/** Every photo URL used by any kept version. Throws if a version can't be read. */
export async function usedPhotos(storage: Storage): Promise<Set<string>> {
  const used = new Set<string>();
  for (const v of await storage.listVersions()) {
    for (const url of photosInDocument(
      await readVersionData(storage, v.name),
    )) {
      used.add(url);
    }
  }
  return used;
}

/** The photos clean-photos would delete right now. */
export async function findOrphanPhotos(
  storage: Storage,
  now = new Date(),
): Promise<ImageInfo[]> {
  const [images, used] = await Promise.all([
    storage.listImages(),
    usedPhotos(storage),
  ]);
  return orphanPhotos(images, used, now);
}
