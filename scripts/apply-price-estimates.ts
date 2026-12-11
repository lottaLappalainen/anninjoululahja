/**
 * npm run apply-price-estimates [-- --dry-run]
 * Writes each recipe's S-kaupat price estimate from data/price-estimates.json into
 * data/recipes/<id>.json as `priceOverrideEur.S` (the whole recipe, in euros; the app
 * shows it per serving). Recipes not in the file are left as they are.
 * Re-import afterwards: npm run import-recipes (and -- --blob for the real recipes).
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = "data/recipes";
const ESTIMATES = "data/price-estimates.json";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const doc = JSON.parse(await readFile(ESTIMATES, "utf8")) as {
    version: number;
    recipes: Record<string, { totalEur: number; perServingEur: number }>;
  };
  if (doc.version !== 1) throw new Error(`${ESTIMATES}: version pitää olla 1`);

  let changed = 0;
  const problems: string[] = [];
  for (const [id, e] of Object.entries(doc.recipes)) {
    if (!Number.isFinite(e.totalEur) || e.totalEur < 0 || e.totalEur > 1000) {
      problems.push(`✗ ${id}: totalEur ${e.totalEur} ei kelpaa`);
      continue;
    }
    const file = path.join(DIR, `${id}.json`);
    let text: string;
    try {
      text = await readFile(file, "utf8");
    } catch {
      problems.push(`✗ ${id}: reseptiä ei ole`);
      continue;
    }
    const recipe = JSON.parse(text) as {
      priceOverrideEur?: { K: number | null; S: number | null };
    };
    recipe.priceOverrideEur = {
      K: recipe.priceOverrideEur?.K ?? null,
      S: e.totalEur,
    };
    const next = JSON.stringify(recipe, null, 2) + "\n";
    if (next !== text) {
      changed++;
      if (!dryRun) await writeFile(file, next);
    }
  }

  for (const p of problems) console.error(p);
  console.log(
    `${dryRun ? "(kuivaharjoitus) " : ""}${changed} tiedostoa ${dryRun ? "muuttuisi" : "päivitetty"} / ${Object.keys(doc.recipes).length}.`,
  );
  if (problems.length) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
