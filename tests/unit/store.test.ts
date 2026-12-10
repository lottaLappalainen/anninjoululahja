// @vitest-environment node
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { planImport } from "@/lib/import";
import { createLocalStorage } from "@/lib/storage/local";
import { timeFromVersionName, newVersionName } from "@/lib/storage/types";
import {
  commit,
  KEEP_VERSIONS,
  readLatestDocument,
  writeDocument,
} from "@/lib/store";
import { loadSeed, makeRecipe } from "./fixtures";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "reseptit-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const versionFiles = async () =>
  (await readdir(path.join(dir, "recipes"))).sort();

describe("version names", () => {
  it("round-trip their time and never repeat within a millisecond", () => {
    const a = newVersionName("aaaa", 1_000);
    const b = newVersionName("bbbb", 1_000);
    expect(b.time.getTime()).toBeGreaterThan(a.time.getTime());
    expect(timeFromVersionName(b.name)?.getTime()).toBe(b.time.getTime());
    expect(a.name < b.name).toBe(true);
  });
});

describe("local storage and commit", () => {
  it("starts from an empty document when nothing is saved", async () => {
    const doc = await readLatestDocument(createLocalStorage(dir));
    expect(doc.recipes).toEqual([]);
  });

  it("seed is read back as the latest document", async () => {
    const storage = createLocalStorage(dir);
    const result = await writeDocument(storage, loadSeed());
    expect(result.ok).toBe(true);
    expect(
      (await readLatestDocument(storage)).recipes.map((r) => r.id),
    ).toEqual(loadSeed().recipes.map((r) => r.id));
  });

  it("a mutation writes a new version file and never overwrites", async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    const before = await versionFiles();
    const result = await commit(storage, [
      { type: "setCooked", id: "linssibolognese-m3q8", cooked: true },
    ]);
    expect(result.ok).toBe(true);
    const after = await versionFiles();
    expect(after).toHaveLength(before.length + 1);
    expect(after.slice(0, before.length)).toEqual(before);
    const latest = await readLatestDocument(storage);
    expect(
      latest.recipes.find((r) => r.id === "linssibolognese-m3q8")?.cooked,
    ).toBe(true);
  });

  it("a failed mutation or invalid document writes nothing", async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    expect(
      await commit(storage, [{ type: "deleteRecipe", id: "ei-ole-zzzz" }]),
    ).toEqual({ ok: false, error: "not_found" });
    const bad = await writeDocument(storage, {
      version: 1,
      updatedAt: "nyt",
      recipes: [],
    });
    expect(bad.ok).toBe(false);
    expect(await versionFiles()).toHaveLength(1);
  });

  it(`keeps only the newest ${KEEP_VERSIONS} versions`, async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    for (let i = 0; i < KEEP_VERSIONS + 4; i++) {
      await commit(storage, [
        { type: "setCooked", id: "linssibolognese-m3q8", cooked: i % 2 === 0 },
      ]);
    }
    const files = await versionFiles();
    expect(files).toHaveLength(KEEP_VERSIONS);
    const latest = await readLatestDocument(storage);
    expect(
      latest.recipes.find((r) => r.id === "linssibolognese-m3q8")?.cooked,
    ).toBe(false); // last i is odd
  });

  it("parallel commits are serialised and none is lost", async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    await Promise.all([
      commit(storage, [
        { type: "setCooked", id: "linssibolognese-m3q8", cooked: true },
      ]),
      commit(storage, [
        { type: "setCooked", id: "banaanipannukakut-h6t9", cooked: true },
      ]),
      commit(storage, [
        { type: "setRating", id: "tofu-kasviscurry-p2d5", rating: 5 },
      ]),
    ]);
    const { recipes } = await readLatestDocument(storage);
    expect(recipes.find((r) => r.id === "linssibolognese-m3q8")?.cooked).toBe(
      true,
    );
    expect(recipes.find((r) => r.id === "banaanipannukakut-h6t9")?.cooked).toBe(
      true,
    );
    expect(recipes.find((r) => r.id === "tofu-kasviscurry-p2d5")?.rating).toBe(
      5,
    );
  });

  it("refuses to read a broken latest version instead of treating it as empty", async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    await writeFile(
      path.join(dir, "recipes", "v-2099-01-01T00-00-00-000Z-zzzz.json"),
      "{ rikki",
    );
    await expect(readLatestDocument(storage)).rejects.toThrow();
  });
});

describe("planImport", () => {
  const file = (r: ReturnType<typeof makeRecipe>, name = `${r.id}.json`) => ({
    name,
    text: JSON.stringify(r),
  });

  it("adds new recipes, keeps her cooked/rating/photo on update, skips unchanged", () => {
    const saved = makeRecipe({
      id: "puuro-aaaa",
      cooked: true,
      rating: 5,
      image:
        "https://abc123.public.blob.vercel-storage.com/images/puuro-aaaa-x1.webp",
    });
    const doc = {
      version: 1 as const,
      updatedAt: saved.updatedAt,
      recipes: [saved, makeRecipe({ id: "sama-bbbb" })],
    };
    const plan = planImport(doc, [
      file(makeRecipe({ id: "uusi-cccc", title: "Uusi" })),
      file(makeRecipe({ id: "puuro-aaaa", title: "Puuro 2" })),
      file(makeRecipe({ id: "sama-bbbb", updatedAt: "2026-12-09T00:00:00Z" })),
    ]);
    expect(plan.added).toEqual(["Uusi"]);
    expect(plan.updated).toEqual(["Puuro 2"]);
    expect(plan.unchanged).toHaveLength(1);
    const update = plan.mutations.find(
      (m) => m.type === "upsertRecipe" && m.recipe.id === "puuro-aaaa",
    );
    expect(update?.type === "upsertRecipe" && update.recipe).toMatchObject({
      cooked: true,
      rating: 5,
      image:
        "https://abc123.public.blob.vercel-storage.com/images/puuro-aaaa-x1.webp",
    });
  });

  it("reports broken JSON, schema errors, wrong file names and duplicate ids per file", () => {
    const doc = {
      version: 1 as const,
      updatedAt: "2026-12-01T10:00:00Z",
      recipes: [],
    };
    const plan = planImport(doc, [
      { name: "rikki.json", text: "{" },
      file(makeRecipe({ id: "arvio-dddd", rating: 3 })),
      file(makeRecipe({ id: "nimi-eeee" }), "vaara.json"),
      file(makeRecipe({ id: "kaksi-ffff" })),
      file(makeRecipe({ id: "kaksi-ffff" })),
    ]);
    expect(plan.invalid.map((f) => f.name)).toEqual([
      "rikki.json",
      "arvio-dddd.json",
      "vaara.json",
      "kaksi-ffff.json",
    ]);
    expect(plan.added).toHaveLength(1);
  });
});

describe("pruning failures", () => {
  it("still reports the save as done when deleting old versions fails", async () => {
    const local = createLocalStorage(dir);
    const storage = {
      ...local,
      deleteVersions: async () => {
        throw new Error("Blob delete timed out");
      },
    };
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => void errors.push(args);
    try {
      const result = await commit(storage, [
        { type: "upsertRecipe", recipe: makeRecipe({ id: "uusi-abcd" }) },
      ]);
      expect(result.ok).toBe(true);
    } finally {
      console.error = original;
    }
    const doc = await readLatestDocument(local);
    expect(doc.recipes.map((r) => r.id)).toEqual(["uusi-abcd"]);
    expect(errors).toHaveLength(1);
  });
});

describe("photos a save leaves unused", () => {
  const photo = (name: string) =>
    `https://abc123.public.blob.vercel-storage.com/images/${name}.webp`;

  it("come from the saved documents, and shared photos are kept", async () => {
    const storage = createLocalStorage(dir);
    const shared = photo("yhteinen-x1");
    const own = photo("oma-x2");
    await writeDocument(storage, {
      version: 1,
      updatedAt: "2026-12-01T10:00:00.000Z",
      recipes: [
        makeRecipe({ id: "eka-aaaa", image: own }),
        makeRecipe({ id: "toka-bbbb", image: shared }),
        makeRecipe({ id: "kolmas-cccc", image: shared }),
      ],
    });

    // Replacing a photo frees the old one.
    const replaced = await commit(storage, [
      {
        type: "upsertRecipe",
        recipe: makeRecipe({ id: "eka-aaaa", image: photo("uusi-x3") }),
      },
    ]);
    expect(replaced.ok && replaced.unusedPhotos).toEqual([own]);

    // Deleting a recipe whose photo another recipe also shows frees nothing.
    const deleted = await commit(storage, [
      { type: "deleteRecipe", id: "toka-bbbb" },
    ]);
    expect(deleted.ok && deleted.unusedPhotos).toEqual([]);

    // Changes that don't touch photos free nothing.
    const cooked = await commit(storage, [
      { type: "setCooked", id: "kolmas-cccc", cooked: true },
    ]);
    expect(cooked.ok && cooked.unusedPhotos).toEqual([]);
  });
});
