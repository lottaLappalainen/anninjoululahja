/**
 * npm run seed [-- --force] [-- --blob]
 * Writes data/seed.json as the first saved version (local files; the real recipes in
 * Vercel Blob only with --blob, after confirmation). Refuses if recipes already exist, unless --force.
 */
import { readFile } from "node:fs/promises";
import { writeDocument } from "../src/lib/store";
import { formatIssues } from "./issues";
import { confirmWrite, targetStorage } from "./target";

async function main() {
  const force = process.argv.includes("--force");
  const storage = targetStorage();
  const existing = await storage.listVersions();
  if (existing.length > 0 && !force) {
    console.error(
      `Tallennuksia on jo ${existing.length} (${storage.kind}). Esimerkkidataa ei kirjoitettu.\n` +
        "Aja uudelleen lipulla --force, jos haluat silti lisätä sen uusimmaksi versioksi (vanhat versiot säilyvät).",
    );
    process.exit(1);
  }
  if (
    !(await confirmWrite(
      storage,
      "Esimerkkidata kirjoitetaan uusimmaksi versioksi",
    ))
  ) {
    console.log("Peruttu: mitään ei kirjoitettu.");
    process.exit(1);
  }
  const seed: unknown = JSON.parse(await readFile("data/seed.json", "utf8"));
  const result = await writeDocument(storage, seed);
  if (!result.ok) {
    console.error(
      "data/seed.json ei kelpaa:\n" +
        ("issues" in result ? formatIssues(result.issues) : result.error),
    );
    process.exit(1);
  }
  console.log(
    `Esimerkkidata tallennettu (${storage.kind}): ${result.doc.recipes.length} reseptiä, versio ${result.version.name}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
