/**
 * npm run restore                 lists saved versions, newest first (number, time, recipe count)
 * npm run restore -- <number>     saves that version again as the newest one
 * npm run restore -- <name>       the same, by version name (recipes/v-….json)
 *
 * Add --blob to work on the real recipes in Vercel Blob (needs BLOB_READ_WRITE_TOKEN);
 * without it, local files. Restoring to the real recipes asks for confirmation (or --yes).
 * Nothing is deleted: the versions in between stay in the history.
 */
import type { Storage, VersionInfo } from "../src/lib/storage";
import { RecipesDocument } from "../src/lib/schema";
import { readVersionData, restoreVersion } from "../src/lib/store";
import { formatIssues } from "./issues";
import { confirmWrite, positionalArgs, targetStorage } from "./target";

const time = (d: Date) =>
  d.toLocaleString("fi-FI", {
    timeZone: "Europe/Helsinki",
    dateStyle: "short",
    timeStyle: "medium",
  });

async function describe(storage: Storage, v: VersionInfo): Promise<string> {
  try {
    const parsed = RecipesDocument.safeParse(
      await readVersionData(storage, v.name),
    );
    return parsed.success
      ? `${parsed.data.recipes.length} reseptiä`
      : "ei kelpaa";
  } catch {
    return "ei luettavissa";
  }
}

async function main() {
  const storage = targetStorage();
  const versions = await storage.listVersions();
  const [arg] = positionalArgs();

  if (!arg) {
    if (versions.length === 0) {
      console.log(`Ei tallennettuja versioita (${storage.kind}).`);
      return;
    }
    const details = await Promise.all(
      versions.map((v) => describe(storage, v)),
    );
    console.log(`Tallennetut versiot (${storage.kind}), uusin ensin:\n`);
    versions.forEach((v, i) => {
      const mark = i === 0 ? "  ← nykyinen" : "";
      console.log(
        `${String(i + 1).padStart(3)}. ${time(v.uploadedAt)}  ${details[i].padEnd(14)} ${v.name}${mark}`,
      );
    });
    console.log(
      `\nPalauta: npm run restore -- ${storage.kind === "blob" ? "--blob " : ""}<numero>`,
    );
    return;
  }

  const index = /^\d+$/.test(arg)
    ? Number(arg) - 1
    : versions.findIndex((v) => v.name === arg);
  const target = versions[index];
  if (!target) {
    console.error(
      `Versiota "${arg}" ei löytynyt. Katso lista: npm run restore`,
    );
    process.exit(1);
  }
  if (index === 0) {
    console.log("Tämä on jo nykyinen versio. Mitään ei muutettu.");
    return;
  }

  if (
    !(await confirmWrite(
      storage,
      `${time(target.uploadedAt)} tallennettu versio palautetaan uusimmaksi`,
    ))
  ) {
    console.log("Peruttu: mitään ei muutettu.");
    process.exit(1);
  }
  const result = await restoreVersion(storage, target.name);
  if (!result.ok) {
    const why =
      "issues" in result
        ? formatIssues(result.issues)
        : result.error === "too_large"
          ? `liian suuri (${result.bytes} tavua)`
          : result.error;
    console.error(`Versiota ei voitu palauttaa:\n${why}`);
    process.exit(1);
  }
  console.log(
    `Palautettu ${time(target.uploadedAt)} tallennettu versio (${result.doc.recipes.length} reseptiä).\n` +
      `Uusi versio: ${result.version.name}\n` +
      "Sovellus näyttää sen viimeistään minuutin kuluttua.",
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
