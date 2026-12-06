import type { MealType } from "./schema";

/** Finnish names shown in the UI. "Iltsukkapaltsukka" is the playful name for iltapala, on purpose. */
export const MEAL_LABELS: Record<MealType, string> = {
  aamupala: "Aamupala",
  lounas: "Lounas",
  paivallinen: "Päivällinen",
  iltapala: "Iltsukkapaltsukka",
  jalkiruoka: "Jälkiruoka",
};
