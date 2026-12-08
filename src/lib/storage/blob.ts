import { del, get, list, put } from "@vercel/blob";
import { randomId } from "../ids";
import {
  IMAGE_PREFIX,
  newestFirst,
  newVersionName,
  VERSION_PREFIX,
  type ImageInfo,
  type Storage,
  type VersionInfo,
} from "./types";

/**
 * Vercel Blob storage for production. Reads go past the CDN (`useCache: false`),
 * because the CDN may serve an old copy right after a write.
 *
 * BLOB_ACCESS selects "public" (default) or "private" for the recipe versions;
 * it must match the store's access setting.
 */
export function createBlobStorage(
  token: string,
  access: "public" | "private" = "public",
): Storage {
  return {
    kind: "blob",

    async listVersions() {
      const versions: VersionInfo[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: VERSION_PREFIX, cursor, token });
        for (const b of page.blobs)
          versions.push({
            name: b.pathname,
            uploadedAt: new Date(b.uploadedAt),
          });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return versions.sort(newestFirst);
    },

    async readVersion(name) {
      const result = await get(name, { access, useCache: false, token });
      if (!result || result.statusCode !== 200)
        throw new Error(`Versiota ei löytynyt: ${name}`);
      return new Response(result.stream).text();
    },

    async writeVersion(json) {
      const { name, time } = newVersionName(randomId(4));
      await put(name, json, {
        access,
        token,
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "application/json; charset=utf-8",
        cacheControlMaxAge: 60,
      });
      return { name, uploadedAt: time };
    },

    async deleteVersions(names) {
      if (names.length > 0) await del(names, { token });
    },

    async deleteImage(url) {
      await del(url, { token });
    },

    async listImages() {
      const images: ImageInfo[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: IMAGE_PREFIX, cursor, token });
        for (const b of page.blobs)
          images.push({ url: b.url, uploadedAt: new Date(b.uploadedAt) });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return images;
    },
  };
}
