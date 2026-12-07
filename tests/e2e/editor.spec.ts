import { expect, test, type Page } from "@playwright/test";

/*
 * Phase 9 "done when": a full recipe with products can be created and edited on an
 * iPhone-sized screen, drafts survive a reload, delete works. Changes data: run the dev
 * server with LOCAL_DATA_DIR pointing at a copy (see claude/PROGRESS.md, phase 8).
 */

test.describe.configure({ mode: "serial" });

const TITLE = `Testikeitto ${Date.now().toString(36)}`;

async function fillProduct(
  page: Page,
  row: number,
  store: "K-kauppa" | "S-kauppa",
  p: { name: string; url: string; size: string; price: string },
) {
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: store }).click();
  await sheet.getByLabel("Tuotteen nimi").fill(p.name);
  await sheet.getByLabel("Linkki").fill(p.url);
  await sheet.getByLabel("Pakkauskoko").fill(p.size);
  await sheet.getByLabel("Hinta", { exact: true }).fill(p.price);
  void row;
}

test("create a full recipe with products", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Lisää resepti" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Uusi resepti" }),
  ).toBeVisible();

  // Saving without a title shows the error next to the field.
  await page.getByRole("button", { name: "Tallenna" }).click();
  await expect(page.getByText("Anna reseptille nimi.")).toBeVisible();

  await page.getByLabel("Nimi", { exact: true }).fill(TITLE);
  await page.getByRole("button", { name: "Lounas" }).click();
  await page.getByRole("switch", { name: "Vegaaninen" }).click();
  await page.getByLabel("Valmistusaika").fill("30");
  await page.getByLabel("Annoksia").fill("4");
  await page.getByLabel("Proteiini / annos").fill("22,5");
  await page.getByLabel("Hiilarit / annos").fill("45");
  await expect(
    page.getByText("Paljon hiilihydraatteja – sopisiko treeniä ennen?"),
  ).toBeVisible();

  // Rows: Enter in the last row adds a new one.
  await page.getByLabel("Määrä, rivi 1").fill("400 g");
  await page.getByLabel("Aines, rivi 1").fill("tofua");
  await page.getByLabel("Aines, rivi 1").press("Enter");
  await expect(page.getByLabel("Määrä, rivi 2")).toBeFocused();
  await page.getByLabel("Määrä, rivi 2").fill("1 rkl");
  await page.getByLabel("Aines, rivi 2").fill("öljyä");

  await page
    .getByRole("button", { name: "Tuotteet ja muut valinnat: tofua" })
    .click();
  await fillProduct(page, 1, "K-kauppa", {
    name: "Pirkka luomu tofu",
    url: "https://www.k-ruoka.fi/kauppa/tuote/tofu",
    size: "270 g",
    price: "2,49",
  });
  await fillProduct(page, 1, "S-kauppa", {
    name: "Kotimaista tofu",
    url: "https://www.s-kaupat.fi/tuote/tofu",
    size: "250 g",
    price: "2,19",
  });
  await expect(page.getByText(/Hinta tarkistettu/)).toBeVisible();
  await page.getByRole("button", { name: "Valmis" }).click();
  await expect(page.getByText("K: Pirkka luomu tofu 2,49 €")).toBeVisible();

  await page
    .getByRole("button", { name: "Tuotteet ja muut valinnat: öljyä" })
    .click();
  await page.getByRole("switch", { name: "Perustarvike" }).click();
  await page.getByRole("button", { name: "Valmis" }).click();
  await expect(page.getByText("Tuotteista n. 2 €").first()).toBeVisible();

  await page.getByLabel("Vaihe 1", { exact: true }).fill("Paista tofu.");
  await page.getByRole("button", { name: "Lisää vaihe" }).click();
  await page.getByLabel("Vaihe 2", { exact: true }).fill("Lisää kastike.");
  await page.getByLabel("Tunnisteet").fill("testi,");
  await expect(
    page.getByRole("button", { name: "Poista tunniste testi" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Tallenna" }).click();
  // The toast shows as soon as the save is done, before the recipe page has loaded.
  await expect(page.getByText("Tallennettu")).toBeVisible();
  await expect(page).toHaveURL(/\/resepti\/testikeitto-/);
  await expect(
    page.getByRole("heading", { level: 1, name: TITLE }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Pirkka luomu tofu · 270 g/ }),
  ).toBeVisible();
  await expect(page.getByText("Paista tofu.")).toBeVisible();
  await expect(page.getByText("öljyä")).toBeVisible();

  // A new recipe starts empty again, not with the one just saved.
  await page.getByLabel("Takaisin resepteihin").click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Lisää resepti" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Uusi resepti" }),
  ).toBeVisible();
  await expect(page.getByLabel("Nimi", { exact: true })).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Jatka luonnosta" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Peruuta" }).click();
  await expect(page).toHaveURL("/");
});

test("edit, keep a draft over a reload, and save", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("searchbox", { name: "Hae reseptejä" }).fill(TITLE);
  await page.getByRole("link", { name: new RegExp(TITLE) }).click();
  await page.getByRole("link", { name: "Muokkaa" }).click();
  await expect(
    page.getByRole("heading", { name: "Muokkaa reseptiä" }),
  ).toBeVisible();
  await expect(page.getByLabel("Nimi", { exact: true })).toHaveValue(TITLE);

  // Move "öljyä" above "tofua" with the sheet's buttons.
  await page
    .getByRole("button", { name: "Tuotteet ja muut valinnat: öljyä" })
    .click();
  await page.getByRole("button", { name: "Ylös" }).click();
  await page.getByRole("button", { name: "Valmis" }).click();
  await expect(page.getByLabel("Aines, rivi 1")).toHaveValue("öljyä");

  await page.getByLabel("Muistiinpanot").fill("Hyvää riisin kanssa.");
  await page.waitForTimeout(2000); // the draft is written after a short pause
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Jatka luonnosta" }).click();
  await expect(page.getByLabel("Muistiinpanot")).toHaveValue(
    "Hyvää riisin kanssa.",
  );
  await expect(page.getByLabel("Aines, rivi 1")).toHaveValue("öljyä");

  // Leaving through a link asks first.
  await page.getByRole("button", { name: "Peruuta" }).click();
  await expect(page.getByText("Hylätäänkö muutokset?")).toBeVisible();
  await page.getByRole("button", { name: "Jatka muokkausta" }).click();

  await page.getByRole("button", { name: "Tallenna" }).click();
  await expect(page).toHaveURL(/\/resepti\/testikeitto-[a-z0-9-]+$/);
  await expect(page.getByText("Hyvää riisin kanssa.")).toBeVisible();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Hyvää riisin kanssa.")).toBeVisible();
  const items = page.getByRole("list", { name: /Ainekset|Perustarvikkeet/ });
  void items;

  // The draft is gone after saving.
  await page.getByRole("link", { name: "Muokkaa" }).click();
  await expect(page.getByLabel("Nimi", { exact: true })).toHaveValue(TITLE);
  await expect(
    page.getByRole("button", { name: "Jatka luonnosta" }),
  ).toHaveCount(0);
});

test("delete the recipe", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("searchbox", { name: "Hae reseptejä" }).fill(TITLE);
  await page.getByRole("link", { name: new RegExp(TITLE) }).click();
  await page.getByRole("link", { name: "Muokkaa" }).click();
  await page.getByRole("button", { name: "Poista resepti" }).click();
  await page.getByRole("button", { name: "Poista", exact: true }).click();
  await expect(page.getByText("Resepti poistettu")).toBeVisible();
  // The list may come back with the earlier search still in place, which is fine.
  await expect(page).toHaveURL(/:\d+\/(\?.*)?$/);
  await page.getByRole("searchbox", { name: "Hae reseptejä" }).fill(TITLE);
  await expect(page.getByRole("link", { name: new RegExp(TITLE) })).toHaveCount(
    0,
  );
});
