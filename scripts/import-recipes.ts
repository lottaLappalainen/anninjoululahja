/**
 * npm run import-recipes [-- --dry-run] [-- --blob]
 * Local files by default; the real recipes in Vercel Blob only with --blob (asks first).
 * Validates every data/recipes/*.json (one recipe per file, see claude/RECIPE_DATA_GUIDE.md)
 * and saves the valid ones as one new version. A recipe whose id already exists is updated,
 * but what she has set in the app is kept: cooked, rating and photo.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { planImport } from "../src/lib/import";
import { commit, readLatestDocument } from "../src/lib/store";
import { formatIssues } from "./issues";
import { confirmWrite, targetStorage } from "./target";

const DIR = "data/recipes";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  let names: string[];
  try {
    names = (await readdir(DIR)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    names = [];
  }
  if (names.length === 0) {
    console.log(`Kansiossa ${DIR} ei ole reseptitiedostoja.`);
    return;
  }

  const files = await Promise.all(
    names.map(async (name) => ({
      name,
      text: await readFile(path.join(DIR, name), "utf8"),
    })),
  );
  const storage = targetStorage();
  const preview = planImport(await readLatestDocument(storage), files);

  for (const f of preview.invalid)
    console.error(
      `✗ ${f.name}\n${f.issues ? formatIssues(f.issues) : `  ${f.error}`}`,
    );
  console.log(
    `${preview.added.length} uutta, ${preview.updated.length} päivitettyä, ${preview.unchanged.length} ennallaan, ${preview.invalid.length} virheellistä (${storage.kind}).`,
  );
  for (const t of preview.added) console.log(`  + ${t}`);
  for (const t of preview.updated) console.log(`  ~ ${t}`);

  if (!dryRun && preview.mutations.length > 0) {
    if (!(await confirmWrite(storage, "Tuonti tallennetaan"))) {
      console.log("Peruttu: mitään ei tallennettu.");
      process.exit(1);
    }
    // Plan again against the newest document inside the save, in case it changed meanwhile.
    const result = await commit(
      storage,
      (doc) => planImport(doc, files).mutations,
    );
    if (!result.ok) {
      console.error(
        "Tallennus epäonnistui:\n" +
          ("issues" in result ? formatIssues(result.issues) : result.error),
      );
      process.exit(1);
    }
    console.log(`Tallennettu versioksi ${result.version.name}.`);
  } else if (dryRun) {
    console.log("Kuivaharjoitus: mitään ei tallennettu.");
  }
  if (preview.invalid.length > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
