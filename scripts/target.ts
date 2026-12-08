/**
 * Which data a script works on. Local files (data/dev or LOCAL_DATA_DIR) by default;
 * the real recipes in Vercel Blob only with --blob (and BLOB_READ_WRITE_TOKEN in the env).
 * Writes to the real recipes ask for confirmation first, unless --yes is given.
 */
import { createInterface } from "node:readline/promises";
import { getStorage, localDataDir, type Storage } from "../src/lib/storage";

const FLAGS = ["--blob", "--yes", "--force", "--dry-run"];

/** Command-line arguments that are not flags, e.g. the version number for restore. */
export function positionalArgs(argv = process.argv.slice(2)): string[] {
  return argv.filter((a) => !FLAGS.includes(a));
}

/** Picks the storage from the flags and says out loud which one it is. */
export function targetStorage(argv = process.argv.slice(2)): Storage {
  const wantBlob = argv.includes("--blob");
  if (wantBlob) process.env.STORAGE = "blob";
  const storage = getStorage();
  if (wantBlob && storage.kind !== "blob") {
    console.error(
      "--blob vaatii BLOB_READ_WRITE_TOKEN-muuttujan (esim. .env.local). Mitään ei tehty.",
    );
    process.exit(1);
  }
  console.log(
    storage.kind === "blob"
      ? "Kohde: OIKEAT RESEPTIT (Vercel Blob)\n"
      : `Kohde: paikalliset tiedostot (${localDataDir()})\n`,
  );
  return storage;
}

/** True when the write may go ahead: always for local files; asked for the real recipes. */
export async function confirmWrite(
  storage: Storage,
  what: string,
  argv = process.argv.slice(2),
): Promise<boolean> {
  if (storage.kind !== "blob" || argv.includes("--yes")) return true;
  if (!process.stdin.isTTY) {
    console.error(
      "Oikeisiin resepteihin kirjoittaminen vaatii vahvistuksen. Aja uudelleen lipulla --yes.",
    );
    return false;
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(
      `${what} (kohde: OIKEAT RESEPTIT). Kirjoita "kyllä" jatkaaksesi: `,
    );
    return answer.trim().toLocaleLowerCase("fi") === "kyllä";
  } finally {
    rl.close();
  }
}
