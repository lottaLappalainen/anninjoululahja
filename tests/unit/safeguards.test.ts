// @vitest-environment node
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import { guardedSave } from "@/lib/guardedSave";
import { MutationSchema, type Mutation } from "@/lib/mutations";
import { clientIp, createRateLimiter, type RateLimiter } from "@/lib/rateLimit";
import { LIMITS, Recipe } from "@/lib/schema";
import { createLocalStorage } from "@/lib/storage/local";
import type { VersionInfo } from "@/lib/storage/types";
import {
  commit,
  MAX_DOCUMENT_BYTES,
  readLatestDocument,
  restoreVersion,
  versionsToPrune,
  writeDocument,
  type CommitResult,
} from "@/lib/store";
import {
  IMAGE_CONTENT_TYPES,
  isAllowedImagePath,
  MAX_IMAGE_BYTES,
} from "@/lib/uploads";
import { loadSeed, makeDoc, makeRecipe } from "./fixtures";

const {
  createdAt: _c,
  updatedAt: _u,
  ...input
} = makeRecipe({ id: "puuro-aaaa" });

describe("search engines", () => {
  it("robots.txt disallows everything", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});

describe("mutation input from the browser", () => {
  const ok = (m: unknown) => MutationSchema.safeParse(m).success;

  it("accepts every valid kind of mutation", () => {
    expect(ok({ type: "upsertRecipe", recipe: input })).toBe(true);
    expect(ok({ type: "deleteRecipe", id: "puuro-aaaa" })).toBe(true);
    expect(ok({ type: "setCooked", id: "puuro-aaaa", cooked: true })).toBe(
      true,
    );
    expect(ok({ type: "setRating", id: "puuro-aaaa", rating: null })).toBe(
      true,
    );
    expect(ok({ type: "setRating", id: "puuro-aaaa", rating: 5 })).toBe(true);
  });

  it("rejects unknown types, extra fields and wrong values", () => {
    expect(ok({ type: "dropEverything" })).toBe(false);
    expect(ok({ type: "deleteRecipe", id: "puuro-aaaa", all: true })).toBe(
      false,
    );
    expect(ok({ type: "deleteRecipe", id: "../recipes" })).toBe(false);
    expect(ok({ type: "setCooked", id: "puuro-aaaa", cooked: "yes" })).toBe(
      false,
    );
    expect(ok({ type: "setRating", id: "puuro-aaaa", rating: 6 })).toBe(false);
    expect(ok({ type: "setRating", id: "puuro-aaaa", rating: 2.5 })).toBe(
      false,
    );
    expect(ok({ type: "upsertRecipe", recipe: { ...input, hacked: 1 } })).toBe(
      false,
    );
    expect(ok(null)).toBe(false);
  });

  it("rejects oversized recipes", () => {
    const upsert = (patch: object) =>
      ok({ type: "upsertRecipe", recipe: { ...input, ...patch } });
    expect(upsert({ title: "a".repeat(LIMITS.titleMax + 1) })).toBe(false);
    expect(upsert({ notes: "a".repeat(LIMITS.notesMax + 1) })).toBe(false);
    expect(upsert({ steps: ["a".repeat(LIMITS.stepMax + 1)] })).toBe(false);
    expect(
      upsert({
        steps: Array.from({ length: LIMITS.stepsMax + 1 }, () => "Sekoita."),
      }),
    ).toBe(false);
    const ingredient = (i: number) => ({
      id: `i${i}`,
      amount: "1",
      name: "suola",
      staple: true,
      products: { K: null, S: null },
    });
    expect(
      upsert({
        ingredients: Array.from({ length: LIMITS.ingredientsMax + 1 }, (_, i) =>
          ingredient(i),
        ),
      }),
    ).toBe(false);
    expect(
      upsert({
        source: {
          name: "Blogi",
          url: "https://a.fi/" + "a".repeat(LIMITS.urlMax),
        },
      }),
    ).toBe(false);
  });
});

describe("photo URLs", () => {
  const image = (url: string) =>
    Recipe.safeParse(makeRecipe({ image: url })).success;

  it("only allows photos in the app's own Blob store under images/", () => {
    expect(
      image(
        "https://abc123.public.blob.vercel-storage.com/images/puuro-aaaa-Xy12.webp",
      ),
    ).toBe(true);
    // A private link would not show in the browser, and uploads are always public.
    expect(
      image("https://abc123.private.blob.vercel-storage.com/images/puuro.jpg"),
    ).toBe(false);
    expect(image("https://example.com/images/puuro.webp")).toBe(false);
    expect(
      image("https://abc123.public.blob.vercel-storage.com/recipes/v-1.json"),
    ).toBe(false);
    expect(
      image(
        "https://abc123.public.blob.vercel-storage.com.evil.fi/images/a.webp",
      ),
    ).toBe(false);
    expect(
      image("http://abc123.public.blob.vercel-storage.com/images/a.webp"),
    ).toBe(false);
  });
});

describe("dates", () => {
  const recipeAt = (createdAt: string) =>
    Recipe.safeParse(makeRecipe({ createdAt })).success;

  it("accepts only real days and times", () => {
    expect(recipeAt("2026-12-08T10:15:00.000Z")).toBe(true);
    expect(recipeAt("2024-02-29T00:00:00Z")).toBe(true);
    expect(recipeAt("2026-02-30T10:15:00Z")).toBe(false);
    expect(recipeAt("2026-13-01T10:15:00Z")).toBe(false);
    expect(recipeAt("2026-12-08T25:00:00Z")).toBe(false);
  });
});

describe("uploads", () => {
  it("allow only small WebP and JPEG photos", () => {
    expect(IMAGE_CONTENT_TYPES).toEqual(["image/webp", "image/jpeg"]);
    expect(MAX_IMAGE_BYTES).toBe(2 * 1024 * 1024);
  });

  it("allow only simple names under images/", () => {
    expect(isAllowedImagePath("images/puuro-aaaa.webp")).toBe(true);
    expect(isAllowedImagePath("images/puuro.jpg")).toBe(true);
    expect(isAllowedImagePath("images/puuro.jpeg")).toBe(true);
    expect(isAllowedImagePath("recipes/v-1.json")).toBe(false);
    expect(isAllowedImagePath("images/../recipes/x.webp")).toBe(false);
    expect(isAllowedImagePath("images/sub/puuro.webp")).toBe(false);
    expect(isAllowedImagePath("images/puuro.svg")).toBe(false);
    expect(isAllowedImagePath("images/puuro.webp.html")).toBe(false);
    expect(isAllowedImagePath("images/Puuro.webp")).toBe(false);
    expect(isAllowedImagePath(`images/${"a".repeat(200)}.webp`)).toBe(false);
  });
});

describe("rate limiting", () => {
  it("allows the limit per window, then refuses until the window passes", () => {
    const limiter = createRateLimiter({ limit: 3, windowMs: 1000 });
    expect([1, 2, 3, 4].map(() => limiter.take("a", 0))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(limiter.take("b", 10)).toBe(true);
    expect(limiter.take("a", 999)).toBe(false);
    expect(limiter.take("a", 1000)).toBe(true);
  });

  it("keeps memory bounded", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 2 });
    limiter.take("a", 0);
    limiter.take("b", 0);
    expect(limiter.take("c", 0)).toBe(true);
    expect(limiter.take("c", 1)).toBe(false);
  });

  it("reads the caller's IP from Vercel's headers", () => {
    expect(
      clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })),
    ).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("guarded save", () => {
  const always: RateLimiter = { take: () => true };
  const saved: CommitResult = {
    ok: true,
    doc: makeDoc([]),
    recipe: null,
    version: { name: "v", uploadedAt: new Date() },
    unusedPhotos: [],
  };

  it("saves a valid mutation", async () => {
    const apply = vi.fn(async (_m: Mutation) => saved);
    expect(
      await guardedSave({ type: "deleteRecipe", id: "puuro-aaaa" }, "ip", {
        limiter: always,
        apply,
      }),
    ).toEqual({
      ok: true,
      recipe: null,
    });
    expect(apply).toHaveBeenCalledWith({
      type: "deleteRecipe",
      id: "puuro-aaaa",
    });
  });

  it("never saves invalid input and says why", async () => {
    const apply = vi.fn(async () => saved);
    const result = await guardedSave(
      { type: "upsertRecipe", recipe: { ...input, title: "" } },
      "ip",
      { limiter: always, apply },
    );
    expect(result).toMatchObject({ ok: false, error: "invalid" });
    expect(result.ok === false && result.issues?.[0].path).toBe("recipe.title");
    expect(apply).not.toHaveBeenCalled();
  });

  it("refuses when the rate limit is hit", async () => {
    const apply = vi.fn(async () => saved);
    const result = await guardedSave(
      { type: "deleteRecipe", id: "puuro-aaaa" },
      "ip",
      {
        limiter: { take: () => false },
        apply,
      },
    );
    expect(result).toMatchObject({ ok: false, error: "rate_limited" });
    expect(apply).not.toHaveBeenCalled();
  });

  it("turns storage errors into a Finnish message without details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await guardedSave(
      { type: "deleteRecipe", id: "puuro-aaaa" },
      "ip",
      {
        limiter: always,
        apply: async () => {
          throw new Error("BLOB_READ_WRITE_TOKEN secret details");
        },
      },
    );
    expect(result).toEqual({
      ok: false,
      error: "failed",
      message: "Tallennus ei onnistunut. Yritä uudelleen.",
    });
  });
});

describe("version history", () => {
  const day = 24 * 60 * 60 * 1000;
  const now = new Date("2026-12-06T12:00:00Z");
  const at = (ms: number, n: number): VersionInfo => ({
    name: `v${n}`,
    uploadedAt: new Date(ms),
  });

  it("a burst of saves cannot push out earlier days", () => {
    // 60 saves this morning, then one save at noon on each of the 40 days before.
    const today = Array.from({ length: 60 }, (_, i) =>
      at(now.getTime() - i * 60_000, i),
    );
    const earlier = Array.from({ length: 40 }, (_, d) =>
      at(now.getTime() - (d + 1) * day, 100 + d),
    );
    const pruned = versionsToPrune([...today, ...earlier], now, 50, 30).map(
      (v) => v.name,
    );
    // The newest 50 stay; today's 10 oldest go; the last 30 days each keep their version.
    expect(pruned).toEqual([
      ...today.slice(50).map((v) => v.name),
      ...earlier.slice(30).map((v) => v.name),
    ]);
  });

  it("keeps only the last version of each earlier day", () => {
    const versions = [
      at(now.getTime(), 0),
      at(now.getTime() - day, 1),
      at(now.getTime() - day - 3600_000, 2),
    ];
    expect(versionsToPrune(versions, now, 1, 30).map((v) => v.name)).toEqual([
      "v2",
    ]);
  });
});

describe("restore and size limit", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "reseptit-"));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("restores an older version as the newest one, keeping the history", async () => {
    const storage = createLocalStorage(dir);
    await writeDocument(storage, loadSeed());
    const good = (await storage.listVersions())[0];
    const count = loadSeed().recipes.length;
    await commit(storage, (doc) =>
      doc.recipes.map((r) => ({ type: "deleteRecipe" as const, id: r.id })),
    );
    expect((await readLatestDocument(storage)).recipes).toHaveLength(0);

    const result = await restoreVersion(
      storage,
      good.name,
      () => "2026-12-06T12:00:00.000Z",
    );
    expect(result.ok).toBe(true);
    const latest = await readLatestDocument(storage);
    expect(latest.recipes).toHaveLength(count);
    expect(latest.updatedAt).toBe("2026-12-06T12:00:00.000Z");
    expect(await storage.listVersions()).toHaveLength(3);
  });

  it("refuses to save a document over the size limit", async () => {
    const storage = createLocalStorage(dir);
    const big = (i: number) =>
      makeRecipe({
        id: `iso-${String(i).padStart(4, "0")}`,
        notes: "a".repeat(LIMITS.notesMax),
        steps: Array.from({ length: LIMITS.stepsMax }, () =>
          "b".repeat(LIMITS.stepMax),
        ),
      });
    const count =
      Math.ceil(MAX_DOCUMENT_BYTES / (LIMITS.stepsMax * LIMITS.stepMax)) + 1;
    const result = await writeDocument(
      storage,
      makeDoc(Array.from({ length: count }, (_, i) => big(i))),
    );
    expect(result).toMatchObject({ ok: false, error: "too_large" });
    expect(await storage.listVersions()).toHaveLength(0);
  });
});
