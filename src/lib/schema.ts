import { z } from "zod";

/**
 * The single source of truth for recipe data. Mirrors the data model in
 * claude/PROJECT.md. Keep claude/recipe.schema.json in sync with it: the unit
 * test in tests/unit/schema.test.ts checks that both accept the same example.
 */

export const LIMITS = {
  titleMax: 120,
  sourceNameMax: 80,
  tagsMax: 10,
  tagMax: 30,
  ingredientsMax: 100,
  ingredientIdMax: 20,
  amountMax: 40,
  ingredientNameMax: 120,
  productNameMax: 120,
  packageSizeMax: 40,
  priceMax: 1000,
  stepsMax: 50,
  stepMax: 2000,
  notesMax: 5000,
  recipesMax: 1000,
  recipeIdMax: 140,
  urlMax: 2000,
  imageUrlMax: 300,
} as const;

export const MEAL_TYPES = [
  "aamupala",
  "lounas",
  "paivallinen",
  "iltapala",
  "jalkiruoka",
] as const;
export const MealType = z.enum(MEAL_TYPES);

export const STORE_KEYS = ["K", "S"] as const;
export const StoreKey = z.enum(STORE_KEYS);

/**
 * How long before training the recipe suits, in minutes: 30 = a very light snack (porridge),
 * 60 = a real meal but not a heavy one, 120 = a full, heavier portion. null = not before
 * training. "After training" is not stored: it follows from the protein (isPostWorkout).
 */
export const PRE_WORKOUT_MINUTES = [30, 60, 120] as const;
export const PreWorkoutMin = z
  .union([z.literal(30), z.literal(60), z.literal(120)])
  .nullable();

/** Protein per serving (g) from which a recipe counts as an after-training meal. */
export const POST_WORKOUT_PROTEIN_G = 20;

export const isPostWorkout = (proteinPerServingG: number | null) =>
  proteinPerServingG !== null && proteinPerServingG >= POST_WORKOUT_PROTEIN_G;

/**
 * Older data (stored versions, backups, recipe files) has `preWorkout: boolean` instead of
 * `preWorkoutMin`. The old yes meant "a carb-rich meal", so it becomes the 2 h slot.
 */
export function upgradeLegacyRecipe(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  if (!("preWorkout" in raw) || "preWorkoutMin" in raw) return raw;
  const { preWorkout, ...rest } = raw as Record<string, unknown>;
  if (typeof preWorkout !== "boolean") return raw;
  return { ...rest, preWorkoutMin: preWorkout ? 120 : null };
}

const httpUrl = z
  .string()
  .max(LIMITS.urlMax)
  .regex(/^https?:\/\//, "Linkin pitää alkaa http:// tai https://");

/**
 * Photos must be in this app's own Blob store, under images/ (uploads go through /api/upload).
 * Only public links: uploads are public, and a private link would not show in the browser.
 */
export const IMAGE_URL_PATTERN =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/images\/[A-Za-z0-9._-]+$/;

/** True if the date part names a real calendar day (no 2026-02-30 or month 13). */
function isRealDay(text: string): boolean {
  const day = text.slice(0, 10);
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

const isoDateTime = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?Z$/,
    "Aika ISO-muodossa (UTC)",
  )
  .refine(isRealDay, "Päivää ei ole olemassa");
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Päivämäärä muodossa VVVV-KK-PP")
  .refine(isRealDay, "Päivää ei ole olemassa");
const nullableNumber = (max: number) => z.number().min(0).max(max).nullable();
const nullableInt = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullable();

export const RecipeId = z
  .string()
  .max(LIMITS.recipeIdMax)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*-[a-z0-9]{4}$/,
    "Virheellinen reseptin tunniste",
  );

export const Product = z.strictObject({
  name: z.string().min(1).max(LIMITS.productNameMax),
  url: httpUrl.nullable(),
  packageSize: z.string().max(LIMITS.packageSizeMax),
  priceEur: z.number().min(0).max(LIMITS.priceMax),
  priceCheckedAt: isoDate,
});

export const Ingredient = z
  .strictObject({
    id: z.string().min(1).max(LIMITS.ingredientIdMax),
    amount: z.string().max(LIMITS.amountMax),
    name: z.string().min(1).max(LIMITS.ingredientNameMax),
    staple: z.boolean(),
    products: z.strictObject({ K: Product.nullable(), S: Product.nullable() }),
  })
  .refine(
    (i) => !i.staple || (i.products.K === null && i.products.S === null),
    {
      message: "Perustarvikkeella ei ole tuotteita",
      path: ["products"],
    },
  );

const recipeFields = {
  id: RecipeId,
  title: z.string().trim().min(1, "Nimi puuttuu").max(LIMITS.titleMax),
  source: z
    .strictObject({
      name: z.string().min(1).max(LIMITS.sourceNameMax),
      url: httpUrl.nullable(),
    })
    .nullable(),
  image: z
    .string()
    .max(LIMITS.imageUrlMax)
    .regex(
      IMAGE_URL_PATTERN,
      "Kuvan pitää olla sovelluksen omassa kuvavarastossa",
    )
    .nullable(),
  mealTypes: z
    .array(MealType)
    .refine((a) => new Set(a).size === a.length, "Sama ateria kahdesti"),
  tags: z
    .array(z.string().min(1).max(LIMITS.tagMax))
    .max(LIMITS.tagsMax)
    .refine((a) => new Set(a).size === a.length, "Sama tunniste kahdesti"),
  vegan: z.boolean(),
  preWorkoutMin: PreWorkoutMin,
  totalTimeMin: nullableInt(1, 1440),
  servings: nullableInt(1, 100),
  proteinPerServingG: nullableNumber(300),
  carbsPerServingG: nullableNumber(500),
  nutritionEstimated: z.boolean(),
  ingredients: z.array(Ingredient).max(LIMITS.ingredientsMax),
  priceOverrideEur: z.strictObject({
    K: nullableNumber(LIMITS.priceMax),
    S: nullableNumber(LIMITS.priceMax),
  }),
  steps: z.array(z.string().min(1).max(LIMITS.stepMax)).max(LIMITS.stepsMax),
  notes: z.string().max(LIMITS.notesMax),
  cooked: z.boolean(),
  rating: z.number().int().min(1).max(5).nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
};

type RatingFields = { cooked: boolean; rating: number | null };
const ratingNeedsCooked = <T extends RatingFields>(r: T) =>
  r.cooked || r.rating === null;
const ratingMessage = {
  message: "Arvion voi antaa vain kokatulle reseptille",
  path: ["rating"],
};

const uniqueIngredientIds = (r: { ingredients: { id: string }[] }) =>
  new Set(r.ingredients.map((i) => i.id)).size === r.ingredients.length;
const ingredientIdMessage = {
  message: "Ainesten tunnisteet toistuvat",
  path: ["ingredients"],
};

const RecipeObject = z.strictObject(recipeFields);

export const Recipe = z.preprocess(
  upgradeLegacyRecipe,
  RecipeObject.refine(ratingNeedsCooked, ratingMessage).refine(
    uniqueIngredientIds,
    ingredientIdMessage,
  ),
);

/** A recipe as sent by the form or an import: the server sets the timestamps, and a new recipe gets its id there. */
export const RecipeInput = z.preprocess(
  upgradeLegacyRecipe,
  RecipeObject.omit({
    createdAt: true,
    updatedAt: true,
  })
    .extend({ id: RecipeId.optional() })
    .refine(ratingNeedsCooked, ratingMessage)
    .refine(uniqueIngredientIds, ingredientIdMessage),
);

export const RecipesDocument = z
  .strictObject({
    version: z.literal(1),
    updatedAt: isoDateTime,
    recipes: z.array(Recipe).max(LIMITS.recipesMax),
  })
  .refine(
    (d) => new Set(d.recipes.map((r) => r.id)).size === d.recipes.length,
    {
      message: "Reseptien tunnisteet toistuvat",
      path: ["recipes"],
    },
  );

export type MealType = z.infer<typeof MealType>;
export type StoreKey = z.infer<typeof StoreKey>;
export type Product = z.infer<typeof Product>;
export type Ingredient = z.infer<typeof Ingredient>;
export type Recipe = z.infer<typeof Recipe>;
export type PreWorkoutMin = z.infer<typeof PreWorkoutMin>;
export type RecipeInput = z.infer<typeof RecipeInput>;
export type RecipesDocument = z.infer<typeof RecipesDocument>;

export function emptyDocument(now: string): RecipesDocument {
  return { version: 1, updatedAt: now, recipes: [] };
}
