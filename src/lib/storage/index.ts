import path from "node:path";
import { createBlobStorage } from "./blob";
import { createLocalStorage } from "./local";
import type { Storage } from "./types";

export type { Storage, VersionInfo } from "./types";

let cached: Storage | undefined;

/**
 * Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise files under
 * LOCAL_DATA_DIR (default: data/dev). Tests point LOCAL_DATA_DIR at a temp folder.
 */
export function getStorage(): Storage {
  if (cached) return cached;
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  cached = token
    ? createBlobStorage(token, process.env.BLOB_ACCESS === "private" ? "private" : "public")
    : // Local files are for development only; keep the bundler from tracing the whole project.
      createLocalStorage(
        path.resolve(/*turbopackIgnore: true*/ process.env.LOCAL_DATA_DIR ?? "data/dev"),
      );
  return cached;
}
