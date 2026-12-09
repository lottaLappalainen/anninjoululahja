import http from "node:http";
import { expect, test, type Page } from "@playwright/test";

/*
 * Phase 10: photos are shrunk on the phone and uploaded straight to Vercel Blob.
 * Without a Blob store the test stands in for it:
 * - a small local server here plays Blob's upload API. The app must be built with
 *   NEXT_PUBLIC_VERCEL_BLOB_API_URL=http://localhost:3199 (the Blob client's own
 *   override) and the test run with E2E_FAKE_BLOB=1; otherwise these tests are skipped.
 *   (Playwright's request interception can't complete large cross-origin uploads in
 *   WebKit, so a real server is used.)
 * - the upload-token route and the image URLs are answered per page.
 * Changes data: run against a server with LOCAL_DATA_DIR pointing at a copy.
 */

test.describe.configure({ mode: "serial" });
// Headless WebKit on Windows draws the animated ocean without a GPU, which made the edit
// form take 4–9 s to appear after "Muokkaa" (0.85 s with motion off). Photos don't need it.
test.use({ reducedMotion: "reduce" });
test.skip(
  !process.env.E2E_FAKE_BLOB,
  "Needs a build with NEXT_PUBLIC_VERCEL_BLOB_API_URL=http://localhost:3199",
);

const FAKE_BLOB_PORT = 3199;
const STORE = "https://teststore.public.blob.vercel-storage.com";
const TITLE = `Kuvatesti ${Date.now().toString(36)}`;

type Uploaded = { pathname: string; contentType: string; bytes: Buffer };
const uploads: Uploaded[] = [];
let blobServer: http.Server;

test.beforeAll(async () => {
  blobServer = http.createServer((req, res) => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-methods", "PUT, OPTIONS");
    res.setHeader(
      "access-control-allow-headers",
      req.headers["access-control-request-headers"] ?? "*",
    );
    if (req.method === "OPTIONS") return void res.writeHead(204).end();
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const query = new URL(req.url ?? "/", "http://x").searchParams;
      const pathname = query.get("pathname") ?? "";
      const contentType = String(req.headers["x-content-type"] ?? "");
      uploads.push({ pathname, contentType, bytes: Buffer.concat(chunks) });
      const url = `${STORE}/${pathname}`;
      res.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          url,
          downloadUrl: `${url}?download=1`,
          pathname,
          contentType,
          contentDisposition: "inline",
        }),
      );
    });
  });
  await new Promise<void>((resolve) =>
    blobServer.listen(FAKE_BLOB_PORT, resolve),
  );
});

test.afterAll(
  () => new Promise<void>((resolve) => blobServer.close(() => resolve())),
);

/** Answers the upload-token route and serves uploaded photos for this page. */
async function fakeBlob(page: Page): Promise<void> {
  const payload = Buffer.from(JSON.stringify({ test: true })).toString(
    "base64",
  );
  await page.route("**/api/upload", (route) =>
    route.fulfill({
      json: {
        type: "blob.generate-client-token",
        clientToken: `vercel_blob_client_teststore_${Buffer.from(`sig.${payload}`).toString("base64")}`,
      },
    }),
  );
  // Photos are shown through Next's image optimizer, or directly: serve the uploaded bytes.
  const serve = (target: string) =>
    uploads.find((u) => target.endsWith(u.pathname));
  await page.route("**/_next/image?**", async (route) => {
    const target = new URL(route.request().url()).searchParams.get("url") ?? "";
    const hit = serve(target);
    if (!hit) return route.continue();
    await route.fulfill({ body: hit.bytes, contentType: hit.contentType });
  });
  await page.route(`${STORE}/**`, async (route) => {
    const hit = serve(route.request().url());
    if (!hit) return route.fulfill({ status: 404 });
    await route.fulfill({ body: hit.bytes, contentType: hit.contentType });
  });
}

/** A camera-sized (4032×3024) JPEG with real detail, made in the browser. */
async function cameraPhoto(page: Page, hue: number): Promise<Buffer> {
  const base64 = await page.evaluate(async (h) => {
    const c = document.createElement("canvas");
    c.width = 4032;
    c.height = 3024;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, `hsl(${h} 70% 75%)`);
    g.addColorStop(1, `hsl(${h + 60} 60% 40%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = `hsl(${(h + i) % 360} 70% ${30 + (i % 50)}% / 0.6)`;
      const r = 5 + ((i * 37) % 60);
      ctx.beginPath();
      ctx.arc((i * 997) % c.width, (i * 613) % c.height, r, 0, 7);
      ctx.fill();
    }
    const blob = await new Promise<Blob>((r) =>
      c.toBlob((b) => r(b!), "image/jpeg", 0.95),
    );
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }, hue);
  return Buffer.from(base64, "base64");
}

/** Width and height of an uploaded image, decoded in the browser. */
async function sizeOf(page: Page, u: Uploaded) {
  return page.evaluate(
    async ({ b64, type }) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bin], { type }));
      return { width: bmp.width, height: bmp.height };
    },
    { b64: u.bytes.toString("base64"), type: u.contentType },
  );
}

/** Waits until the photo is shrunk and uploaded (the form can be saved again). */
async function photoReady(page: Page) {
  await expect(page.getByText(/Käsitellään kuvaa|Ladataan kuvaa/)).toHaveCount(
    0,
    {
      timeout: 20_000,
    },
  );
  await expect(page.getByRole("button", { name: "Tallenna" })).toBeEnabled();
}

async function choosePhoto(page: Page, hue: number) {
  const photo = await cameraPhoto(page, hue);
  await page.locator('input[type="file"]').setInputFiles({
    name: "IMG_0001.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });
  // Processing starts at once; then wait for the upload to finish.
  await expect(
    page.getByText(/Käsitellään kuvaa|Ladataan kuvaa/),
  ).toBeVisible();
  await photoReady(page);
  return photo;
}

test("add a photo to a new recipe", async ({ page }) => {
  await fakeBlob(page);
  const before = uploads.length;
  await page.goto("/uusi");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Nimi", { exact: true }).fill(TITLE);

  const original = await choosePhoto(page, 330);
  expect(original.length).toBeGreaterThan(1_000_000);
  await expect(page.getByRole("button", { name: "Vaihda kuva" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Tallenna" })).toBeEnabled();

  expect(uploads).toHaveLength(before + 1);
  const u = uploads.at(-1);
  expect(u!.pathname).toMatch(/^images\/kuvatesti-[a-z0-9-]+\.(webp|jpg)$/);
  expect(["image/webp", "image/jpeg"]).toContain(u!.contentType);
  expect(u!.bytes.length).toBeLessThan(2 * 1024 * 1024);
  expect(await sizeOf(page, u!)).toEqual({ width: 1600, height: 1200 });
  console.log(
    `photo: ${(original.length / 1024).toFixed(0)} KB → ${(u!.bytes.length / 1024).toFixed(0)} KB ${u!.contentType}`,
  );

  await page.getByRole("button", { name: "Tallenna" }).click();
  await expect(page.getByText("Tallennettu")).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: TITLE }),
  ).toBeVisible();
  const hero = page.locator("article img").first();
  await expect(hero).toBeVisible();
  await expect
    .poll(() => hero.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  // The list shows it too.
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("searchbox", { name: "Hae reseptejä" }).fill(TITLE);
  const thumb = page
    .getByRole("link", { name: new RegExp(TITLE) })
    .locator("img");
  await expect
    .poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test("replace, then remove the photo", async ({ page }) => {
  await fakeBlob(page);
  const before = uploads.length;
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("searchbox", { name: "Hae reseptejä" }).fill(TITLE);
  await page.getByRole("link", { name: new RegExp(TITLE) }).click();
  await page.getByRole("link", { name: "Muokkaa" }).click();
  // The edit form streams in after a skeleton; slow in software-rendered WebKit.
  await expect(page.getByRole("button", { name: "Vaihda kuva" })).toBeVisible({
    timeout: 15_000,
  });

  await choosePhoto(page, 180);
  await expect(page.getByRole("button", { name: "Tallenna" })).toBeEnabled();
  expect(uploads).toHaveLength(before + 1);
  await page.getByRole("button", { name: "Tallenna" }).click();
  await expect(page.getByText("Tallennettu")).toBeVisible();
  await expect(page.locator("article img").first()).toHaveAttribute(
    "src",
    new RegExp(
      encodeURIComponent(uploads.at(-1)!.pathname).replace(/\./g, "\\."),
    ),
  );

  await page.getByRole("link", { name: "Muokkaa" }).click();
  await page.getByRole("button", { name: "Poista kuva" }).click();
  await expect(page.getByRole("button", { name: /Lisää kuva/ })).toBeVisible();
  await page.getByRole("button", { name: "Tallenna" }).click();
  await expect(page.getByText("Tallennettu")).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: TITLE }),
  ).toBeVisible();
  await expect(page.locator("article img")).toHaveCount(0);

  // Clean up the test recipe.
  await page.getByRole("link", { name: "Muokkaa" }).click();
  await page.getByRole("button", { name: "Poista resepti" }).click();
  await page.getByRole("button", { name: "Poista", exact: true }).click();
  await expect(page.getByText("Resepti poistettu")).toBeVisible();
});
