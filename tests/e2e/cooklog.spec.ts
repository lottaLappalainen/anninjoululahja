import { expect, test, type Page } from "@playwright/test";

/*
 * Phase 8 "done when": rapid taps end in the right saved state after a reload, and a
 * failed save rolls back with a toast. These tests change data, so run the dev server
 * with LOCAL_DATA_DIR pointing at a copy (see claude/PROGRESS.md, phase 8).
 */

// The tests share one recipe, so they must not run at the same time.
test.describe.configure({ mode: "serial" });

/** The 1–5 stars (the K/S switch is a radio group too). */
const stars = (page: Page) =>
  page.getByRole("radiogroup", { name: "Arvosana" });

/**
 * Recipe cards on the list. Cache Components keeps the previous page mounted but hidden,
 * so only visible links count.
 */
const cards = (page: Page) => page.locator('ul a[href^="/resepti/"]:visible');

/** Counts finished Server Action requests (POSTs to the page). */
function countSaves(page: Page) {
  let done = 0;
  page.on("requestfinished", (req) => {
    if (req.method() === "POST" && req.headers()["next-action"]) done++;
  });
  page.on("requestfailed", (req) => {
    if (req.method() === "POST") done++;
  });
  return () => done;
}

async function openFirstRecipe(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const href = await cards(page).first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  await page.waitForLoadState("networkidle");
  return href!;
}

/** Brings the recipe to "not cooked" before a test. */
async function resetCooked(page: Page) {
  const saves = countSaves(page);
  const cooked = page.getByRole("button", { name: "Kokattu" });
  const notCooked = page.getByRole("button", { name: "Merkitse kokatuksi" });
  // Wait for the page to load before checking which state it is in.
  await expect(cooked.or(notCooked)).toBeVisible();
  if (await cooked.isVisible()) {
    const rated =
      (await stars(page).getByRole("radio", { checked: true }).count()) > 0;
    await cooked.click();
    if (rated)
      await page.getByRole("button", { name: "Poista merkintä" }).click();
    await expect.poll(saves).toBe(1);
  }
  await expect(
    page.getByRole("button", { name: "Merkitse kokatuksi" }),
  ).toBeVisible();
}

test("rapid taps end in the right saved state", async ({ page }) => {
  await openFirstRecipe(page);
  await resetCooked(page);
  const saves = countSaves(page);

  await page.getByRole("button", { name: "Merkitse kokatuksi" }).click();
  await stars(page).getByRole("radio", { name: "3/5 tähteä" }).click();
  await stars(page).getByRole("radio", { name: "5/5 tähteä" }).click();
  await expect(
    stars(page).getByRole("radio", { name: "5/5 tähteä" }),
  ).toBeChecked();

  await expect.poll(saves).toBe(3);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Kokattu" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    stars(page).getByRole("radio", { name: "5/5 tähteä" }),
  ).toBeChecked();

  // Unmarking a rated recipe asks first, then clears the rating too.
  const more = countSaves(page);
  await page.getByRole("button", { name: "Kokattu" }).click();
  await expect(page.getByText("Poistetaanko kokattu-merkintä?")).toBeVisible();
  await page.getByRole("button", { name: "Poista merkintä" }).click();
  await expect(stars(page)).toHaveCount(0);
  await expect.poll(more).toBe(1);

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("button", { name: "Merkitse kokatuksi" }),
  ).toBeVisible();
});

test("the list shows the new state after going back", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const card = cards(page).first();
  const title = (await card.locator("h2").innerText()).trim();
  await card.click();
  await resetCooked(page);
  const saves = countSaves(page);
  await page.getByRole("button", { name: "Merkitse kokatuksi" }).click();
  await stars(page).getByRole("radio", { name: "4/5 tähteä" }).click();
  await expect.poll(saves).toBe(2);

  await page.getByLabel("Takaisin resepteihin").click();
  await expect(page).toHaveURL("/");
  const sameCard = cards(page).filter({ hasText: title }).first();
  await expect(sameCard.getByRole("img", { name: "4/5 tähteä" })).toBeVisible();

  await sameCard.click();
  await resetCooked(page);
});

test("a failed save rolls back and offers a retry", async ({
  page,
  context,
}) => {
  await openFirstRecipe(page);
  await resetCooked(page);

  await context.setOffline(true);
  await page.getByRole("button", { name: "Merkitse kokatuksi" }).click();
  await expect(page.getByText("Tarkista nettiyhteys")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Merkitse kokatuksi" }),
  ).toBeVisible();

  await context.setOffline(false);
  const saves = countSaves(page);
  await page.getByRole("button", { name: "Yritä uudelleen" }).click();
  await expect(page.getByRole("button", { name: "Kokattu" })).toBeVisible();
  await expect.poll(saves).toBe(1);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "Kokattu" })).toBeVisible();

  await resetCooked(page);
});
