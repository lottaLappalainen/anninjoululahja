import { randomId, slugify } from "./ids";
import { IMAGE_URL_PATTERN, type Recipe } from "./schema";
import { isAllowedImagePath } from "./uploads";

/** Longest side of a stored photo, in pixels: sharp on a phone, small to load. */
export const PHOTO_MAX_SIDE = 1600;

/** Encoding qualities tried in order until the photo is under the target size. */
export const PHOTO_QUALITIES = [0.82, 0.72, 0.62] as const;

/** Size aimed for; anything up to the upload limit (2 MB) is still accepted. */
export const PHOTO_TARGET_BYTES = 400 * 1024;

/** Photos straight from a phone camera are 2–15 MB; refuse anything absurd before decoding. */
export const PHOTO_MAX_INPUT_BYTES = 40 * 1024 * 1024;

/** Scales a size down (never up) so its longest side fits `max`. */
export function fitWithin(
  width: number,
  height: number,
  max = PHOTO_MAX_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Upload name for a photo: images/<recipe id or title slug>-<random>.<ext>.
 * Blob adds its own random suffix too, so names never collide.
 */
export function photoPathname(
  seed: string,
  contentType: "image/webp" | "image/jpeg",
): string {
  const base = slugify(seed, 60).replace(/-+$/, "") || "resepti";
  const ext = contentType === "image/webp" ? "webp" : "jpg";
  const pathname = `images/${base}-${randomId(6)}.${ext}`;
  // The upload route checks the same rule; fall back to a safe name if they ever drift.
  if (!isAllowedImagePath(pathname))
    return `images/resepti-${randomId(6)}.${ext}`;
  return pathname;
}

/**
 * Photos that are no longer used after a save: the old photo when it was replaced or
 * removed, or the photo of a deleted recipe (`after` = null). Only our own Blob photo
 * URLs are ever returned, so nothing else can be deleted.
 */
export function unusedPhotos(
  before: Pick<Recipe, "image"> | null,
  after: Pick<Recipe, "image"> | null,
): string[] {
  const old = before?.image ?? null;
  if (!old || old === (after?.image ?? null)) return [];
  return IMAGE_URL_PATTERN.test(old) ? [old] : [];
}
