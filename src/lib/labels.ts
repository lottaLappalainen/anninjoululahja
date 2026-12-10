import type { MealType } from "./schema";

/** Finnish names shown in the UI. "Iltsukkapaltsukka" is the playful name for iltapala, on purpose. */
export const MEAL_LABELS: Record<MealType, string> = {
  aamupala: "Aamupala",
  lounas: "Lounas",
  paivallinen: "Päivällinen",
  iltapala: "Iltsukkapaltsukka",
  jalkiruoka: "Jälkiruoka",
};

/** Filter choices around training (keys match WORKOUT_OPTIONS in filters.ts). */
export const WORKOUT_LABELS = {
  "30": "30 min ennen",
  "60": "1 h ennen",
  "120": "2 h ennen",
  post: "Treenin jälkeen",
} as const;

/** Tags on the recipe page and cards, by minutes before training. */
export const PRE_WORKOUT_TAGS = {
  30: "30 min ennen treeniä",
  60: "1 h ennen treeniä",
  120: "2 h ennen treeniä",
} as const;

/** What each pre-workout slot means, shown in the editor (the user's own definitions). */
export const PRE_WORKOUT_HELP = {
  30: "Hyvin kevyt välipala, esim. puuro",
  60: "Kunnon ateria, mutta ei raskas",
  120: "Täysi annos, raskaampikin ruoka",
} as const;

export const TRIED_LABELS = { yes: "Kokeiltu", no: "Kokeilematta" } as const;

/** "1 resepti", "5 reseptiä". */
export const resultLabel = (n: number) =>
  `${n} ${n === 1 ? "resepti" : "reseptiä"}`;
