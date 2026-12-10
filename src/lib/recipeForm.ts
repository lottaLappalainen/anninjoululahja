import { z } from "zod";
import { newIngredientId } from "./ids";
import {
  IMAGE_URL_PATTERN,
  LIMITS,
  MEAL_TYPES,
  PreWorkoutMin,
  RecipeId,
  STORE_KEYS,
  upgradeLegacyRecipe,
  type Ingredient,
  type MealType,
  type Product,
  type Recipe,
  type RecipeInput,
  type StoreKey,
} from "./schema";

/*
 * The edit form works on plain, JSON-friendly values (strings, numbers or null), so they
 * can be stored as a draft in localStorage. These helpers turn a recipe into form values
 * and back. Empty text becomes null, empty rows are dropped, and the result is checked
 * against the real schema on the server as well.
 */

export type ProductFormValues = {
  name: string;
  url: string;
  packageSize: string;
  priceEur: number | null;
  /** "YYYY-MM-DD"; set to today when the price changes. */
  priceCheckedAt: string | null;
};

export type IngredientFormValues = {
  /** Named ingredientId, not id: react-hook-form uses `id` for its own row keys. */
  ingredientId: string;
  amount: string;
  name: string;
  staple: boolean;
  products: Record<StoreKey, ProductFormValues>;
};

export type RecipeFormValues = {
  title: string;
  /** Photo URL in Blob storage, or null. */
  image: string | null;
  mealTypes: MealType[];
  vegan: boolean;
  preWorkoutMin: PreWorkoutMin;
  totalTimeMin: number | null;
  servings: number | null;
  proteinPerServingG: number | null;
  carbsPerServingG: number | null;
  ingredients: IngredientFormValues[];
  priceOverrideEur: Record<StoreKey, number | null>;
  steps: { text: string }[];
  notes: string;
  tags: string[];
  sourceName: string;
  sourceUrl: string;
};

/** Carbs per serving from which the form suggests a pre-workout slot. */
export const PRE_WORKOUT_CARBS_G = 40;

export const emptyProduct = (): ProductFormValues => ({
  name: "",
  url: "",
  packageSize: "",
  priceEur: null,
  priceCheckedAt: null,
});

export const emptyIngredient = (): IngredientFormValues => ({
  ingredientId: newIngredientId(),
  amount: "",
  name: "",
  staple: false,
  products: { K: emptyProduct(), S: emptyProduct() },
});

function productToForm(p: Product | null): ProductFormValues {
  if (!p) return emptyProduct();
  return {
    name: p.name,
    url: p.url ?? "",
    packageSize: p.packageSize,
    priceEur: p.priceEur,
    priceCheckedAt: p.priceCheckedAt,
  };
}

/** Form values for a recipe, or for a new empty recipe (one empty ingredient row and step). */
export function toFormValues(recipe: Recipe | null): RecipeFormValues {
  if (!recipe) {
    return {
      title: "",
      image: null,
      mealTypes: [],
      vegan: false,
      preWorkoutMin: null,
      totalTimeMin: null,
      servings: null,
      proteinPerServingG: null,
      carbsPerServingG: null,
      ingredients: [emptyIngredient()],
      priceOverrideEur: { K: null, S: null },
      steps: [{ text: "" }],
      notes: "",
      tags: [],
      sourceName: "",
      sourceUrl: "",
    };
  }
  return {
    title: recipe.title,
    image: recipe.image,
    mealTypes: [...recipe.mealTypes],
    vegan: recipe.vegan,
    preWorkoutMin: recipe.preWorkoutMin,
    totalTimeMin: recipe.totalTimeMin,
    servings: recipe.servings,
    proteinPerServingG: recipe.proteinPerServingG,
    carbsPerServingG: recipe.carbsPerServingG,
    ingredients: recipe.ingredients.map((i) => ({
      ingredientId: i.id,
      amount: i.amount,
      name: i.name,
      staple: i.staple,
      products: {
        K: productToForm(i.products.K),
        S: productToForm(i.products.S),
      },
    })),
    priceOverrideEur: { ...recipe.priceOverrideEur },
    steps: recipe.steps.map((text) => ({ text })),
    notes: recipe.notes,
    tags: [...recipe.tags],
    sourceName: recipe.source?.name ?? "",
    sourceUrl: recipe.source?.url ?? "",
  };
}

const blank = (s: string) => s.trim() === "";
const orNull = (s: string) => (blank(s) ? null : s.trim());

export function isProductEmpty(p: ProductFormValues): boolean {
  return (
    blank(p.name) && blank(p.url) && blank(p.packageSize) && p.priceEur === null
  );
}

export function isIngredientEmpty(i: IngredientFormValues): boolean {
  return (
    blank(i.amount) &&
    blank(i.name) &&
    STORE_KEYS.every((s) => isProductEmpty(i.products[s]))
  );
}

/** Today as "YYYY-MM-DD" in the phone's own time zone. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function productFromForm(p: ProductFormValues, now: string): Product | null {
  if (isProductEmpty(p)) return null;
  return {
    name: p.name.trim(),
    url: orNull(p.url),
    packageSize: p.packageSize.trim(),
    // NaN (an unreadable price) never reaches a save: validation stops it first.
    priceEur: Number.isFinite(p.priceEur) ? (p.priceEur as number) : 0,
    priceCheckedAt: p.priceCheckedAt ?? now,
  };
}

export function ingredientFromForm(
  i: IngredientFormValues,
  now: string,
): Ingredient {
  return {
    id: i.ingredientId,
    amount: i.amount.trim(),
    name: i.name.trim(),
    staple: i.staple,
    // A staple (salt, oil…) never has products; anything typed for it is dropped.
    products: i.staple
      ? { K: null, S: null }
      : {
          K: productFromForm(i.products.K, now),
          S: productFromForm(i.products.S, now),
        },
  };
}

/**
 * The recipe to save. Fields the form doesn't edit (cooked, rating,
 * nutritionEstimated) come from the recipe being edited. `now` is "YYYY-MM-DD".
 */
export function toRecipeInput(
  values: RecipeFormValues,
  existing: Recipe | null,
  now: string = today(),
): RecipeInput {
  const sourceName = values.sourceName.trim();
  const sourceUrl = orNull(values.sourceUrl);
  return {
    ...(existing ? { id: existing.id } : {}),
    title: values.title.trim(),
    source:
      sourceName || sourceUrl
        ? { name: sourceName || "Lähde", url: sourceUrl }
        : null,
    image: values.image,
    mealTypes: [...new Set(values.mealTypes)],
    tags: [...new Set(values.tags.map((t) => t.trim()).filter(Boolean))],
    vegan: values.vegan,
    preWorkoutMin: values.preWorkoutMin,
    totalTimeMin: values.totalTimeMin,
    servings: values.servings,
    proteinPerServingG: values.proteinPerServingG,
    carbsPerServingG: values.carbsPerServingG,
    nutritionEstimated: existing?.nutritionEstimated ?? false,
    ingredients: values.ingredients
      .filter((i) => !isIngredientEmpty(i))
      .map((i) => ingredientFromForm(i, now)),
    priceOverrideEur: { ...values.priceOverrideEur },
    steps: values.steps.map((s) => s.text.trim()).filter(Boolean),
    notes: values.notes.trim(),
    cooked: existing?.cooked ?? false,
    rating: existing?.rating ?? null,
  };
}

/* ---------- Validation of the form, with Finnish messages ---------- */

const tooLong = (max: number) => `Enintään ${max} merkkiä.`;
const urlMessage = "Linkin pitää alkaa http:// tai https://";
const httpUrlOrEmpty = z
  .string()
  .max(LIMITS.urlMax, tooLong(LIMITS.urlMax))
  .refine((s) => blank(s) || /^https?:\/\/\S+$/.test(s.trim()), urlMessage);

/** The shape of one store's product fields, without any rules (see ProductForm). */
const ProductShape = z.object({
  name: z.string(),
  url: z.string(),
  packageSize: z.string(),
  // NaN = the price field holds something that isn't a number (see NumberField).
  priceEur: z.number().or(z.nan()).nullable(),
  priceCheckedAt: z.string().nullable(),
});

/** The rules for one store's product, checked only for ingredients that aren't staples. */
const ProductForm = z
  .object({
    name: z.string().max(LIMITS.productNameMax, tooLong(LIMITS.productNameMax)),
    url: httpUrlOrEmpty,
    packageSize: z
      .string()
      .max(LIMITS.packageSizeMax, tooLong(LIMITS.packageSizeMax)),
    priceEur: z
      .number({ error: "Tarkista hinta." })
      .min(0, "Hinta ei voi olla negatiivinen.")
      .max(LIMITS.priceMax, `Enintään ${LIMITS.priceMax} €.`)
      .nullable(),
    priceCheckedAt: z.string().nullable(),
  })
  .superRefine((p, ctx) => {
    if (isProductEmpty(p)) return;
    if (blank(p.name))
      ctx.addIssue({
        code: "custom",
        path: ["name"],
        message: "Kirjoita tuotteen nimi.",
      });
    if (p.priceEur === null)
      ctx.addIssue({
        code: "custom",
        path: ["priceEur"],
        message: "Kirjoita hinta.",
      });
  });

const IngredientForm = z
  .object({
    ingredientId: z.string(),
    amount: z.string().max(LIMITS.amountMax, tooLong(LIMITS.amountMax)),
    name: z
      .string()
      .max(LIMITS.ingredientNameMax, tooLong(LIMITS.ingredientNameMax)),
    staple: z.boolean(),
    products: z.object({ K: ProductShape, S: ProductShape }),
  })
  .superRefine((i, ctx) => {
    if (!isIngredientEmpty(i) && blank(i.name))
      ctx.addIssue({
        code: "custom",
        path: ["name"],
        message: "Kirjoita aines.",
      });
    // A staple's products are dropped on save and its product fields are hidden, so a
    // half-typed product there must not block saving with an error she can't see.
    if (i.staple) return;
    for (const store of STORE_KEYS) {
      const result = ProductForm.safeParse(i.products[store]);
      if (result.success) continue;
      for (const issue of result.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["products", store, ...issue.path.map(String)],
          message: issue.message,
        });
      }
    }
  });

const optionalNumber = (min: number, max: number, int: boolean) => {
  // NumberField reports NaN for text that isn't a number, so it can't be saved as empty.
  const base = z
    .number({ error: "Tarkista numero." })
    .min(min, `Vähintään ${min}.`)
    .max(max, `Enintään ${max}.`);
  return (int ? base.int("Kirjoita kokonaisluku.") : base).nullable();
};

export const RecipeFormSchema = z.object({
  image: z
    .string()
    .regex(
      IMAGE_URL_PATTERN,
      "Kuvan pitää olla sovelluksen omassa kuvavarastossa.",
    )
    .nullable(),
  title: z
    .string()
    .refine((s) => !blank(s), "Anna reseptille nimi.")
    .refine(
      (s) => s.trim().length <= LIMITS.titleMax,
      tooLong(LIMITS.titleMax),
    ),
  mealTypes: z.array(z.enum(MEAL_TYPES)),
  vegan: z.boolean(),
  preWorkoutMin: PreWorkoutMin,
  totalTimeMin: optionalNumber(1, 1440, true),
  servings: optionalNumber(1, 100, true),
  proteinPerServingG: optionalNumber(0, 300, false),
  carbsPerServingG: optionalNumber(0, 500, false),
  ingredients: z
    .array(IngredientForm)
    .max(LIMITS.ingredientsMax, `Enintään ${LIMITS.ingredientsMax} ainesta.`),
  priceOverrideEur: z.object({
    K: optionalNumber(0, LIMITS.priceMax, false),
    S: optionalNumber(0, LIMITS.priceMax, false),
  }),
  steps: z
    .array(
      z.object({
        text: z.string().max(LIMITS.stepMax, tooLong(LIMITS.stepMax)),
      }),
    )
    .max(LIMITS.stepsMax, `Enintään ${LIMITS.stepsMax} vaihetta.`),
  notes: z.string().max(LIMITS.notesMax, tooLong(LIMITS.notesMax)),
  tags: z
    .array(z.string().max(LIMITS.tagMax, tooLong(LIMITS.tagMax)))
    .max(LIMITS.tagsMax, `Enintään ${LIMITS.tagsMax} tunnistetta.`),
  sourceName: z
    .string()
    .max(LIMITS.sourceNameMax, tooLong(LIMITS.sourceNameMax)),
  sourceUrl: httpUrlOrEmpty,
}) satisfies z.ZodType<RecipeFormValues>;

/** Price estimate shown live in the form; same rules as the recipe page. */
export function formIngredients(values: Pick<RecipeFormValues, "ingredients">) {
  const now = today();
  return values.ingredients
    .filter((i) => !isIngredientEmpty(i))
    .map((i) => ingredientFromForm(i, now));
}

/* ---------- Drafts ---------- */

export const DRAFT_PREFIX = "reseptit:luonnos:";
export const draftKey = (recipeId: string | null) =>
  `${DRAFT_PREFIX}${recipeId ?? "uusi"}`;

export type Draft = {
  savedAt: string;
  /** updatedAt of the recipe the draft was started from; null for a new recipe. */
  baseUpdatedAt: string | null;
  values: RecipeFormValues;
  /**
   * For a new recipe: the id its first save attempt used, or null before any attempt.
   * Restoring the draft reuses it, so a save that went through unnoticed is updated,
   * not copied.
   */
  newId: string | null;
};

/** Reads a draft back; anything that doesn't fit the form is ignored. */
export function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Draft>;
    if (typeof data.savedAt !== "string") return null;
    // Drafts from before the workout timing have `preWorkout: boolean`.
    data.values = upgradeLegacyRecipe(data.values) as RecipeFormValues;
    const values = RecipeFormSchema.safeParse(data.values);
    // A draft may hold values that don't validate yet (e.g. no title): accept the shape only.
    const shapeOk =
      values.success ||
      values.error.issues.every(
        (i) =>
          i.code === "custom" || i.code === "too_big" || i.code === "too_small",
      );
    if (!shapeOk) return null;
    return {
      savedAt: data.savedAt,
      baseUpdatedAt: data.baseUpdatedAt ?? null,
      values: data.values as RecipeFormValues,
      // Drafts from before this field, or a broken id, simply have none.
      newId: RecipeId.safeParse(data.newId).success
        ? (data.newId as string)
        : null,
    };
  } catch {
    return null;
  }
}
