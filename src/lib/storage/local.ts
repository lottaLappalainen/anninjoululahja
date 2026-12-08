import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomId } from "../ids";
import {
  newestFirst,
  newVersionName,
  timeFromVersionName,
  VERSION_PREFIX,
  type Storage,
  type VersionInfo,
} from "./types";

/**
 * Stores versions as files on disk, for development and tests (no Vercel needed).
 * Layout mirrors Blob: <baseDir>/recipes/v-….json
 */
export function createLocalStorage(baseDir: string): Storage {
  const versionsDir = path.join(baseDir, VERSION_PREFIX);
  const fileOf = (name: string) => {
    if (
      !name.startsWith(VERSION_PREFIX) ||
      name.includes("..") ||
      !name.endsWith(".json")
    ) {
      throw new Error(`Virheellinen version nimi: ${name}`);
    }
    return path.join(baseDir, name);
  };

  return {
    kind: "local",

    async listVersions() {
      let files: string[];
      try {
        files = await readdir(versionsDir);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
      const versions: VersionInfo[] = [];
      for (const f of files) {
        const name = VERSION_PREFIX + f;
        const uploadedAt = timeFromVersionName(name);
        if (uploadedAt) versions.push({ name, uploadedAt });
      }
      return versions.sort(newestFirst);
    },

    async readVersion(name) {
      return readFile(fileOf(name), "utf8");
    },

    async writeVersion(json) {
      const { name, time } = newVersionName(randomId(4));
      await mkdir(versionsDir, { recursive: true });
      // "wx" fails instead of overwriting, like Blob without allowOverwrite.
      await writeFile(fileOf(name), json, { encoding: "utf8", flag: "wx" });
      return { name, uploadedAt: time };
    },

    async deleteVersions(names) {
      await Promise.all(names.map((n) => rm(fileOf(n), { force: true })));
    },

    async deleteImage(url) {
      // Photos live only in Vercel Blob; locally just record what would be deleted.
      console.info("[paikallinen] poistettaisiin kuva", url);
    },

    async listImages() {
      return [];
    },
  };
}
