/**
 * npm run apply-workout-timing [-- --dry-run]
 * Writes the pre-workout slot from data/workout-timing.json (format: claude/WORKOUT_TIMING_GUIDE.md)
 * into each data/recipes/<id>.json as `preWorkoutMin`, and removes the old `preWorkout` field.
 * A recipe missing from the timing file gets null. Re-import afterwards: npm run import-recipes.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = "data/recipes";
const TIMING = "data/workout-timing.json";
const SLOTS = [30, 60, 120, null] as const;
type Slot = (typeof SLOTS)[number];

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const doc = JSON.parse(await readFile(TIMING, "utf8")) as {
    version: number;
    recipes: Record<string, { pre: Slot; why: string }>;
  };
  if (doc.version !== 1) throw new Error(`${TIMING}: version pitää olla 1`);

  const names = (await readdir(DIR)).filter((f) => f.endsWith(".json")).sort();
  const ids = new Set(names.map((n) => n.replace(/\.json$/, "")));
  const unknown = Object.keys(doc.recipes).filter((id) => !ids.has(id));
  const badSlot = Object.entries(doc.recipes)
    .filter(([, e]) => !SLOTS.includes(e.pre))
    .map(([id]) => id);
  if (unknown.length || badSlot.length) {
    for (const id of unknown) console.error(`✗ ${id}: reseptiä ei ole`);
    for (const id of badSlot)
      console.error(`✗ ${id}: pre pitää olla 30, 60, 120 tai null`);
    process.exit(1);
  }

  const counts = new Map<Slot, number>(SLOTS.map((s) => [s, 0]));
  const missing: string[] = [];
  let changed = 0;
  for (const name of names) {
    const id = name.replace(/\.json$/, "");
    const file = path.join(DIR, name);
    const text = await readFile(file, "utf8");
    const recipe = JSON.parse(text) as Record<string, unknown>;
    const entry = doc.recipes[id];
    if (!entry) missing.push(id);
    const slot: Slot = entry ? entry.pre : null;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);

    // Put preWorkoutMin where preWorkout was, so the files keep their field order.
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(recipe)) {
      if (k === "preWorkout") out.preWorkoutMin = slot;
      else if (k === "preWorkoutMin") out.preWorkoutMin = slot;
      else out[k] = v;
    }
    if (!("preWorkoutMin" in out)) out.preWorkoutMin = slot;
    const next = JSON.stringify(out, null, 2) + "\n";
    if (next !== text) {
      changed++;
      if (!dryRun) await writeFile(file, next);
    }
  }

  console.log(
    `${dryRun ? "(kuivaharjoitus) " : ""}${changed} tiedostoa ${dryRun ? "muuttuisi" : "päivitetty"} / ${names.length}.`,
  );
  console.log(
    `30 min: ${counts.get(30)}, 1 h: ${counts.get(60)}, 2 h: ${counts.get(120)}, ei: ${counts.get(null)}`,
  );
  if (missing.length)
    console.log(`Puuttuu ajoitustiedostosta (saa null): ${missing.join(", ")}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
