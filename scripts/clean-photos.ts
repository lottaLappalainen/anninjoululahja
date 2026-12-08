/**
 * npm run clean-photos -- --blob [--dry-run] [--yes]
 * Deletes uploaded photos that no saved version of the recipes uses and that are
 * more than 30 days old (e.g. a photo picked in the editor but never saved).
 * Photos used by any backup are kept. Local files hold no photos, so without --blob
 * there is nothing to do. Run once a month or so; see OPERATIONS.md.
 */
import { findOrphanPhotos } from "../src/lib/photoCleanup";
import { confirmWrite, targetStorage } from "./target";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const storage = targetStorage();
  const orphans = await findOrphanPhotos(storage);

  if (orphans.length === 0) {
    console.log("Ei poistettavia kuvia.");
    return;
  }
  console.log(`Käyttämättömiä kuvia, yli 30 päivää vanhoja: ${orphans.length}`);
  for (const img of orphans) {
    console.log(`  ${img.uploadedAt.toISOString().slice(0, 10)}  ${img.url}`);
  }
  if (dryRun) {
    console.log("\n--dry-run: mitään ei poistettu.");
    return;
  }
  if (!(await confirmWrite(storage, `Poistetaan ${orphans.length} kuvaa`))) {
    console.log("Peruttu: mitään ei poistettu.");
    process.exit(1);
  }
  for (const img of orphans) await storage.deleteImage(img.url);
  console.log(`Poistettu ${orphans.length} kuvaa.`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
