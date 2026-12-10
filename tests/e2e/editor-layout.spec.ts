import { expect, test, type Page } from "@playwright/test";

/*
 * The ingredient row must fit inside its card: both boxes (amount and name) and the ⋯
 * button visible, no sideways scrolling. The ⋯ panel is a bottom sheet on phones and a
 * centred dialog on wide screens. Doesn't change data.
 */

async function openEditor(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto("/uusi");
  await page
    .getByRole("heading", { name: "Ainekset" })
    .scrollIntoViewIfNeeded();
}

async function box(page: Page, selector: string) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`No box for ${selector}`);
  return b;
}

for (const width of [320, 375, 1280]) {
  test(`ingredient row fits its card at ${width}px`, async ({ page }) => {
    await openEditor(page, width, 800);
    const card = await box(page, 'section[aria-label="Ainekset"]');
    const amount = await box(page, '[aria-label="Määrä, rivi 1"]');
    const name = await box(page, '[aria-label="Aines, rivi 1"]');
    const more = await box(page, '[aria-label^="Tuotteet ja muut valinnat"]');

    expect(amount.width).toBeLessThan(100);
    expect(name.width).toBeGreaterThan(50);
    expect(name.x).toBeGreaterThanOrEqual(amount.x + amount.width);
    expect(more.x).toBeGreaterThanOrEqual(name.x + name.width);
    expect(more.x + more.width).toBeLessThanOrEqual(card.x + card.width + 1);

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(width);
  });
}

test("ingredient panel is centred on a wide screen", async ({ page }) => {
  await openEditor(page, 1280, 900);
  await page
    .getByRole("button", { name: /Tuotteet ja muut valinnat/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300); // let the pop-in animation finish
  const b = await dialog.boundingBox();
  if (!b) throw new Error("No dialog box");
  expect(Math.abs(b.y + b.height / 2 - 450)).toBeLessThan(10);
  expect(Math.abs(b.x + b.width / 2 - 640)).toBeLessThan(10);
});

test("ingredient panel is a bottom sheet on a phone", async ({ page }) => {
  await openEditor(page, 375, 800);
  await page
    .getByRole("button", { name: /Tuotteet ja muut valinnat/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(600); // let the drawer slide in
  const b = await dialog.boundingBox();
  if (!b) throw new Error("No dialog box");
  expect(Math.abs(b.y + b.height - 800)).toBeLessThan(2);
});
