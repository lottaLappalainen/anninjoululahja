import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  findOrphanPhotos,
  orphanPhotos,
  photosInDocument,
  PHOTO_GRACE_MS,
} from "@/lib/photoCleanup";
import { createLocalStorage } from "@/lib/storage/local";
import type { ImageInfo, Storage } from "@/lib/storage/types";
import { makeDoc, makeRecipe } from "./fixtures";

const photo = (name: string) =>
  `https://abc123.public.blob.vercel-storage.com/images/${name}.webp`;
const now = new Date("2026-12-08T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

describe("photosInDocument", () => {
  it("lists the photos the recipes use and skips odd shapes", () => {
    const doc = makeDoc([
      makeRecipe({ id: "a", image: photo("a") }),
      makeRecipe({ id: "b", image: null }),
    ]);
    expect(photosInDocument(doc)).toEqual([photo("a")]);
    expect(photosInDocument(null)).toEqual([]);
    expect(photosInDocument({ recipes: "x" })).toEqual([]);
    expect(photosInDocument({ recipes: [null, { image: 3 }] })).toEqual([]);
  });
});

describe("orphanPhotos", () => {
  it("keeps used photos and recent uploads", () => {
    const images: ImageInfo[] = [
      { url: photo("used"), uploadedAt: daysAgo(90) },
      { url: photo("recent"), uploadedAt: daysAgo(3) },
      { url: photo("old"), uploadedAt: daysAgo(31) },
    ];
    expect(
      orphanPhotos(images, new Set([photo("used")]), now).map((i) => i.url),
    ).toEqual([photo("old")]);
    expect(PHOTO_GRACE_MS).toBe(30 * 86_400_000);
  });
});

describe("findOrphanPhotos", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "kuvat-"));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  /** Local storage for the versions, with a pretend list of uploaded photos. */
  const withImages = (images: ImageInfo[]): Storage => ({
    ...createLocalStorage(dir),
    listImages: async () => images,
  });

  it("keeps a photo that only an older backup uses", async () => {
    const storage = withImages([
      { url: photo("backup"), uploadedAt: daysAgo(60) },
      { url: photo("current"), uploadedAt: daysAgo(60) },
      { url: photo("never-saved"), uploadedAt: daysAgo(60) },
    ]);
    await storage.writeVersion(
      JSON.stringify(makeDoc([makeRecipe({ image: photo("backup") })])),
    );
    await storage.writeVersion(
      JSON.stringify(makeDoc([makeRecipe({ image: photo("current") })])),
    );
    const orphans = await findOrphanPhotos(storage, now);
    expect(orphans.map((i) => i.url)).toEqual([photo("never-saved")]);
  });

  it("deletes nothing if a version can't be read", async () => {
    const storage: Storage = {
      ...withImages([{ url: photo("x"), uploadedAt: daysAgo(60) }]),
      listVersions: async () => [
        { name: "recipes/v-broken.json", uploadedAt: now },
      ],
      readVersion: async () => "{ not json",
    };
    await expect(findOrphanPhotos(storage, now)).rejects.toThrow();
  });
});
