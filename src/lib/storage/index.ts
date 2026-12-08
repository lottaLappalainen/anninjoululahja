import path from "node:path";
import { createBlobStorage } from "./blob";
import { createLocalStorage } from "./local";
import type { Storage } from "./types";

export type { Storage, VersionInfo } from "./types";

let cached: Storage | undefined;

/**
 * The Blob token, when this process may use the real (production) store; otherwise null.
 *
 * On Vercel the connected store is always used. Anywhere else it must be asked for with
 * STORAGE=blob (the scripts' --blob flag sets it), so a token copied into .env.local can
 * never make `npm run dev`, the e2e tests or a script change her real recipes by accident.
 * E2E runs (E2E_TESTS=1) never get the real store, even when asked.
 */
export function blobToken(): string | null {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token || process.env.E2E_TESTS === "1") return null;
  const allowed = process.env.VERCEL === "1" || process.env.STORAGE === "blob";
  return allowed ? token : null;
}

/** The folder used when the real store is not in use (default: data/dev). */
export function localDataDir(): string {
  // Local files are for development only; keep the bundler from tracing the whole project.
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.LOCAL_DATA_DIR ?? "data/dev",
  );
}

/**
 * Vercel Blob when blobToken() allows it, otherwise files under LOCAL_DATA_DIR
 * (default: data/dev). Tests point LOCAL_DATA_DIR at a temp folder.
 */
export function getStorage(): Storage {
  if (cached) return cached;
  const token = blobToken();
  cached = token
    ? createBlobStorage(
        token,
        process.env.BLOB_ACCESS === "private" ? "private" : "public",
      )
    : createLocalStorage(localDataDir());
  return cached;
}
