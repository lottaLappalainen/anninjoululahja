/** One saved version of the recipes document. */
export interface VersionInfo {
  /** Path inside the store, e.g. "recipes/v-2026-12-04T18-00-00-000Z-k3x9.json". */
  name: string;
  uploadedAt: Date;
}

/**
 * Where the recipes document and photos live. Versions are never overwritten:
 * every save writes a new, uniquely named version, and the newest one is current.
 *
 * Photos are uploaded straight from the browser in phase 10 (Vercel Blob client uploads),
 * so the server only needs to delete them.
 */
export interface Storage {
  readonly kind: "local" | "blob";
  /** All versions, newest first. */
  listVersions(): Promise<VersionInfo[]>;
  /** The raw JSON text of one version. */
  readVersion(name: string): Promise<string>;
  /** Saves a new version with a unique name. */
  writeVersion(json: string): Promise<VersionInfo>;
  deleteVersions(names: string[]): Promise<void>;
  /** Deletes a photo by its URL. Unknown URLs are ignored. */
  deleteImage(url: string): Promise<void>;
  /** All photos under images/ (always empty for local storage, which keeps no photos). */
  listImages(): Promise<ImageInfo[]>;
}

/** One uploaded photo. */
export interface ImageInfo {
  url: string;
  uploadedAt: Date;
}

export const VERSION_PREFIX = "recipes/";
export const IMAGE_PREFIX = "images/";

let lastMs = 0;

/**
 * A unique, sortable version name. Times never repeat within one process,
 * so names sort in save order even when two saves land in the same millisecond.
 */
export function newVersionName(
  random: string,
  now = Date.now(),
): { name: string; time: Date } {
  lastMs = Math.max(now, lastMs + 1);
  const time = new Date(lastMs);
  const stamp = time.toISOString().replace(/[:.]/g, "-");
  return { name: `${VERSION_PREFIX}v-${stamp}-${random}.json`, time };
}

/** Reads the time back from a version name made by newVersionName, or null. */
export function timeFromVersionName(name: string): Date | null {
  const m = /v-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-/.exec(
    name,
  );
  return m ? new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`) : null;
}

/** Newest first; equal times fall back to the name, which also sorts by time. */
export function newestFirst(a: VersionInfo, b: VersionInfo): number {
  return (
    b.uploadedAt.getTime() - a.uploadedAt.getTime() ||
    (a.name < b.name ? 1 : a.name > b.name ? -1 : 0)
  );
}
