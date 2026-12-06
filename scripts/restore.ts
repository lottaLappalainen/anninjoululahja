/**
 * npm run restore                 lists saved versions, newest first (number, time, recipe count)
 * npm run restore -- <number>     saves that version again as the newest one
 * npm run restore -- <name>       the same, by version name (recipes/v-….json)
 *
 * Uses local files, or Vercel Blob when BLOB_READ_WRITE_TOKEN is set (.env.local).
 * Nothing is deleted: the versions in between stay in the history.
 */
import { getStorage, type VersionInfo } from "../src/lib/storage";
import { RecipesDocument } from "../src/lib/schema";
import { restoreVersion } from "../src/lib/store";
import { formatIssues } from "./issues";

const time = (d: Date) =>
  d.toLocaleString("fi-FI", {
    timeZone: "Europe/Helsinki",
    dateStyle: "short",
    timeStyle: "medium",
  });

async function describe(
  storage: ReturnType<typeof getStorage>,
  v: VersionInfo,
): Promise<string> {
  try {
    const parsed = RecipesDocument.safeParse(
      JSON.parse(await storage.readVersion(v.name)),
    );
    return parsed.success
      ? `${parsed.data.recipes.length} reseptiä`
      : "ei kelpaa";
  } catch {
    return "ei luettavissa";
  }
}

async function main() {
  const storage = getStorage();
  const versions = await storage.listVersions();
  const arg = process.argv[2];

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
    console.log("\nPalauta: npm run restore -- <numero>");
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
