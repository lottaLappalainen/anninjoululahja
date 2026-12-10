"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Controller,
  FormProvider,
  useForm,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { deleteRecipe, saveRecipe } from "@/actions/recipes";
import { CalmMode } from "@/components/ocean";
import {
  Button,
  Card,
  cn,
  Chip,
  ConfirmDialog,
  FieldLabel,
  Icon,
  NumberField,
  SegmentedControl,
  Textarea,
  TextField,
  Toggle,
  useToast,
  useToastOffset,
} from "@/components/ui";
import { openedFromList } from "@/features/recipe/BackButton";
import { takeEditOrigin } from "@/features/recipe/editOrigin";
import { estimatePrice, missingProducts } from "@/lib/derive";
import { newRecipeId } from "@/lib/ids";
import { formatApproxEur, formatDate } from "@/lib/format";
import { MEAL_LABELS, PRE_WORKOUT_HELP } from "@/lib/labels";
import {
  formIngredients,
  PRE_WORKOUT_CARBS_G,
  RecipeFormSchema,
  toFormValues,
  toRecipeInput,
  type RecipeFormValues,
} from "@/lib/recipeForm";
import {
  isPostWorkout,
  MEAL_TYPES,
  POST_WORKOUT_PROTEIN_G,
  STORE_KEYS,
  type Recipe,
} from "@/lib/schema";
import { IngredientsEditor } from "./IngredientsEditor";
import { PhotoField } from "./PhotoField";
import { StepsEditor } from "./StepsEditor";
import { TagsInput } from "./TagsInput";
import { useDraft } from "./useDraft";
import { useKeyboardInset } from "./useKeyboardInset";
import { useLeaveGuard } from "./useLeaveGuard";

const OFFLINE_MESSAGE =
  "Tallennus ei onnistunut. Tarkista nettiyhteys – kirjoittamasi tiedot ovat tallessa.";

/** The add and edit form: /uusi (recipe = null) and /resepti/[id]/muokkaa. */
export function RecipeForm({ recipe }: { recipe: Recipe | null }) {
  const router = useRouter();
  const { show, dismiss } = useToast();
  // Error toasts whose "Yritä uudelleen" acts on this form. They close when the form leaves
  // the screen (navigating away hides or unmounts it), so a retry can never save changes
  // she has already discarded, or pull her away from the page she went to.
  const errorToasts = useRef(new Set<number>());
  const showError = (options: Parameters<typeof show>[0]) => {
    errorToasts.current.add(show({ ...options, tone: "error" }));
  };
  useEffect(() => {
    const ids = errorToasts.current;
    return () => {
      ids.forEach(dismiss);
      ids.clear();
    };
  }, [dismiss]);
  const [defaults] = useState(() => toFormValues(recipe));
  const form = useForm<RecipeFormValues>({
    defaultValues: defaults,
    resolver: zodResolver(RecipeFormSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: false,
  });
  const { register, control, handleSubmit, formState } = form;
  const [saving, setSaving] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const onPhotoBusy = useCallback((busy: boolean) => setPhotoBusy(busy), []);
  // A new recipe gets its id on the first save attempt and keeps it for every retry, so
  // a save that went through but whose answer was lost updates the recipe on retry
  // instead of creating a second copy. The draft keeps it too, for a retry after a reload.
  const newId = useRef<string | null>(null);
  const draft = useDraft(
    form,
    recipe?.id ?? null,
    recipe?.updatedAt ?? null,
    newId,
  );
  const guard = useLeaveGuard(formState.isDirty && !saving);
  const keyboard = useKeyboardInset();
  const bottomBar = useRef<HTMLDivElement>(null);
  useToastOffset(bottomBar);
  const backHref = recipe ? `/resepti/${recipe.id}` : "/";

  /** Leaves the form after a save or delete without asking. */
  const leaveTo = (href: string, { deleted = false } = {}) => {
    draft.finish();
    guard.disable();
    const fromRecipePage = recipe !== null && takeEditOrigin(recipe.id);
    // Opened from the recipe page: go back to it, so its back button still leads to the list.
    if (fromRecipePage && href === backHref) router.back();
    // Deleted, with list → recipe page → editor behind: step back past the recipe page
    // to the list, so a back swipe can't land on the page of the deleted recipe.
    else if (recipe && fromRecipePage && deleted && openedFromList(recipe.id))
      window.history.go(-2);
    else router.replace(href);
    // Next keeps recent pages mounted in the background, so "Lisää resepti" would show
    // this form again as it is. Start it over empty. (An edit form is replaced anyway:
    // it is keyed by the recipe's updatedAt, which every save changes.)
    if (!recipe) {
      form.reset(toFormValues(null));
      draft.restart();
      newId.current = null;
    }
    setSaving(false);
  };

  const onValid = async (values: RecipeFormValues) => {
    setSaving(true);
    try {
      const input = toRecipeInput(values, recipe);
      if (!recipe && newId.current === null) {
        newId.current = newRecipeId(input.title);
        // Into the draft before the request goes out: if the answer is lost and she
        // reloads, the restored draft saves over the same recipe instead of a copy.
        draft.saveNow();
      }
      if (!recipe) input.id = newId.current ?? undefined;
      const result = await saveRecipe(input);
      if (result.ok && result.recipe) {
        show({ message: "Tallennettu", tone: "success" });
        leaveTo(`/resepti/${result.recipe.id}`);
        return;
      }
      if (!result.ok) {
        console.warn("Tallennus hylättiin", result.issues);
        showError({ message: result.message, onRetry: submit });
      }
    } catch {
      showError({
        message: navigator.onLine
          ? "Tallennus ei onnistunut. Kirjoittamasi tiedot ovat tallessa."
          : OFFLINE_MESSAGE,
        onRetry: submit,
      });
    }
    setSaving(false);
  };

  const onInvalid = (errors: FieldErrors<RecipeFormValues>) => {
    console.debug("Lomakkeessa virheitä", Object.keys(errors));
    show({ tone: "error", message: "Tarkista merkityt kohdat." });
    // Wait for the error messages to render, then bring the first one into view.
    requestAnimationFrame(() => {
      const first = document.querySelector<HTMLElement>(
        "#reseptilomake [aria-invalid='true'], #reseptilomake [data-invalid]",
      );
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      first?.focus({ preventScroll: true });
    });
  };

  const submit = () => void handleSubmit(onValid, onInvalid)();

  const onDelete = async () => {
    if (!recipe) return;
    setSaving(true);
    try {
      const result = await deleteRecipe(recipe.id);
      if (result.ok || result.error === "not_found") {
        show({ message: "Resepti poistettu", tone: "success" });
        leaveTo("/", { deleted: true });
        return;
      }
      showError({ message: result.message, onRetry: onDelete });
    } catch {
      showError({
        message: "Poisto ei onnistunut. Tarkista nettiyhteys.",
        onRetry: onDelete,
      });
    }
    setSaving(false);
  };

  const errors = formState.errors;

  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe pb-[calc(96px+env(safe-area-inset-bottom))]">
      <CalmMode />
      <h1 className="pt-2 pb-4 text-[34px] leading-tight">
        {recipe ? "Muokkaa reseptiä" : "Uusi resepti"}
      </h1>

      <FormProvider {...form}>
        <form
          id="reseptilomake"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          onKeyDown={moveOnEnter}
          className="flex flex-col gap-4"
        >
          <Section title="Perustiedot">
            <TextField
              label="Nimi"
              placeholder="esim. Tofu-kasviscurry"
              autoComplete="off"
              enterKeyHint="next"
              error={errors.title?.message}
              {...register("title")}
            />
            <Controller
              control={control}
              name="image"
              render={({ field }) => (
                <PhotoField
                  value={field.value}
                  onChange={field.onChange}
                  nameSeed={
                    recipe?.id ?? (form.getValues("title") || "resepti")
                  }
                  onBusyChange={onPhotoBusy}
                />
              )}
            />
            <MealTypes />
            <Controller
              control={control}
              name="vegan"
              render={({ field }) => (
                <Toggle
                  label="Vegaaninen"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <WorkoutTiming />
          </Section>

          <Section title="Määrät" hint="Kaikki valinnaisia.">
            <div className="grid grid-cols-2 gap-3">
              <NumberInput
                name="totalTimeMin"
                label="Valmistusaika"
                unit="min"
              />
              <NumberInput name="servings" label="Annoksia" />
              <NumberInput
                name="proteinPerServingG"
                label="Proteiini / annos"
                unit="g"
                decimal
              />
              <NumberInput
                name="carbsPerServingG"
                label="Hiilarit / annos"
                unit="g"
                decimal
              />
            </div>
          </Section>

          <Section title="Ainekset">
            <IngredientsEditor />
          </Section>

          <Section title="Hinta-arvio">
            <PriceEstimate />
          </Section>

          <Section title="Ohje">
            <StepsEditor />
          </Section>

          <Section title="Lisätiedot">
            <Textarea
              label="Muistiinpanot"
              optional
              error={errors.notes?.message}
              {...register("notes")}
            />
            <Controller
              control={control}
              name="tags"
              render={({ field, fieldState }) => (
                <TagsInput
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error?.message}
                />
              )}
            />
            <TextField
              label="Lähde"
              optional
              placeholder="esim. Oma resepti tai sivuston nimi"
              error={errors.sourceName?.message}
              {...register("sourceName")}
            />
            <TextField
              label="Lähteen linkki"
              optional
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              error={errors.sourceUrl?.message}
              {...register("sourceUrl")}
            />
          </Section>

          {recipe && (
            <Button
              variant="danger"
              icon="trash"
              disabled={saving}
              onClick={() => setAskDelete(true)}
              className="mt-2"
            >
              Poista resepti
            </Button>
          )}
        </form>
      </FormProvider>

      <div
        ref={bottomBar}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card-solid/95 pt-3 px-safe pb-safe backdrop-blur-sm"
        style={
          keyboard ? { transform: `translateY(-${keyboard}px)` } : undefined
        }
      >
        <div className="mx-auto flex max-w-[520px] gap-3">
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            disabled={saving}
            onClick={() => guard.request(backHref)}
          >
            Peruuta
          </Button>
          <Button
            type="submit"
            form="reseptilomake"
            size="lg"
            fullWidth
            disabled={saving || photoBusy}
            aria-busy={saving || photoBusy || undefined}
          >
            {saving
              ? "Tallennetaan…"
              : photoBusy
                ? "Kuva latautuu…"
                : "Tallenna"}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={guard.pendingHref !== null}
        onOpenChange={(open) => !open && guard.stay()}
        title="Hylätäänkö muutokset?"
        description="Tallentamattomat muutokset jäävät luonnokseksi tähän laitteeseen."
        confirmLabel="Hylkää"
        cancelLabel="Jatka muokkausta"
        tone="danger"
        onConfirm={guard.leave}
      />

      <ConfirmDialog
        open={draft.offer !== null}
        onOpenChange={(open) => !open && draft.discard()}
        title="Jatketaanko tallentamatonta luonnosta?"
        description={
          draft.offer
            ? `Luonnos ${formatDate(draft.offer.savedAt)}.${draft.offerIsOlder ? " Reseptiä on muokattu luonnoksen jälkeen." : ""}`
            : undefined
        }
        confirmLabel="Jatka luonnosta"
        cancelLabel="Hylkää"
        onConfirm={draft.restore}
      />

      <ConfirmDialog
        open={askDelete}
        onOpenChange={setAskDelete}
        title="Poistetaanko resepti?"
        description="Resepti ja sen kuva poistuvat. Poistoa ei voi perua itse, mutta tekstit voidaan vielä palauttaa varmuuskopiosta."
        confirmLabel="Poista"
        tone="danger"
        onConfirm={() => void onDelete()}
      />
    </main>
  );
}

/** One-line text fields and the textareas, in the order Enter moves through them. */
const TYPING_FIELDS =
  "input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not(:disabled), textarea:not(:disabled)";

/**
 * Enter in a one-line field would submit the form (the browser's "implicit submission"),
 * and on iPhone that is the keyboard's "seuraava" key: she would save and leave the form
 * when she meant to go on to the next field. Saving is only for the Tallenna button, so
 * Enter moves to the next field instead, or closes the keyboard after the last one.
 * Fields with their own Enter handling (ingredient rows, tags) prevent the default first
 * and are left alone; Enter in a textarea still makes a new line.
 *
 * The ingredient sheet is drawn outside the form on the page, but React still passes its
 * key presses up to the form. Its fields are not in the form's list, so the next field
 * is looked up inside whatever holds the field: the sheet (a dialog) or the form.
 */
function moveOnEnter(e: KeyboardEvent<HTMLFormElement>) {
  if (e.key !== "Enter" || e.defaultPrevented || e.nativeEvent.isComposing)
    return;
  const field = e.target;
  if (!(field instanceof HTMLInputElement)) return;
  e.preventDefault();
  const scope =
    field.closest<HTMLElement>('[role="dialog"]') ?? e.currentTarget;
  const fields = Array.from(scope.querySelectorAll<HTMLElement>(TYPING_FIELDS));
  const next = fields[fields.indexOf(field) + 1];
  if (next) next.focus();
  else field.blur();
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <section aria-label={title} className="flex flex-col gap-4">
        <div>
          <h2 className="text-[24px]">{title}</h2>
          {hint && <p className="text-sm text-soft">{hint}</p>}
        </div>
        {children}
      </section>
    </Card>
  );
}

function MealTypes() {
  return (
    <Controller<RecipeFormValues, "mealTypes">
      name="mealTypes"
      render={({ field }) => (
        <div
          role="group"
          aria-labelledby="ateria-otsikko"
          className="flex flex-col gap-1.5"
        >
          <FieldLabel optional>
            <span id="ateria-otsikko">Ateria</span>
          </FieldLabel>
          <div className="flex flex-wrap gap-2">
            {MEAL_TYPES.map((m) => (
              <Chip
                key={m}
                pressed={field.value.includes(m)}
                onPressedChange={(on) =>
                  field.onChange(
                    on
                      ? [...field.value, m]
                      : field.value.filter((x) => x !== m),
                  )
                }
              >
                {MEAL_LABELS[m]}
              </Chip>
            ))}
          </div>
        </div>
      )}
    />
  );
}

const NO_SLOT = "ei";
const PRE_WORKOUT_SEGMENTS = [
  { value: NO_SLOT, label: "Ei" },
  { value: "30", label: "30 min" },
  { value: "60", label: "1 h" },
  { value: "120", label: "2 h" },
] as const;
type PreWorkoutSegment = (typeof PRE_WORKOUT_SEGMENTS)[number]["value"];

/**
 * When the recipe suits training. "Before" is chosen here; "after" follows from the
 * protein per serving, so it is only shown, and updates as the protein field changes.
 */
function WorkoutTiming() {
  const [carbs, protein] = useWatch<
    RecipeFormValues,
    ["carbsPerServingG", "proteinPerServingG"]
  >({ name: ["carbsPerServingG", "proteinPerServingG"] });
  const post = isPostWorkout(protein);
  return (
    <div className="flex flex-col gap-2 px-1 py-2">
      <span className="font-bold text-ink">Ennen treeniä</span>
      <Controller<RecipeFormValues, "preWorkoutMin">
        name="preWorkoutMin"
        render={({ field }) => (
          <>
            <SegmentedControl<PreWorkoutSegment>
              label="Ennen treeniä"
              className="w-full"
              options={PRE_WORKOUT_SEGMENTS}
              value={field.value === null ? NO_SLOT : `${field.value}`}
              onChange={(v) =>
                field.onChange(
                  v === NO_SLOT ? null : (Number(v) as 30 | 60 | 120),
                )
              }
            />
            <p className="text-sm text-soft" aria-live="polite">
              {field.value !== null
                ? `${PRE_WORKOUT_HELP[field.value]}. Pitkäkestoisia hiilihydraatteja energiaksi.`
                : carbs !== null && carbs >= PRE_WORKOUT_CARBS_G
                  ? "Paljon hiilihydraatteja – sopisiko treeniä ennen?"
                  : "Pitkäkestoisia hiilihydraatteja energiaksi treeniin."}
            </p>
          </>
        )}
      />
      <p
        className={cn(
          "mt-1 flex items-center gap-1.5 text-sm font-bold",
          post ? "text-acc" : "text-soft",
        )}
      >
        <Icon name={post ? "check" : "bolt"} size={16} />
        {post
          ? `Sopii treenin jälkeen (vähintään ${POST_WORKOUT_PROTEIN_G} g proteiinia / annos)`
          : `Treenin jälkeen: tarvitaan vähintään ${POST_WORKOUT_PROTEIN_G} g proteiinia / annos`}
      </p>
    </div>
  );
}

type NumberName =
  | "totalTimeMin"
  | "servings"
  | "proteinPerServingG"
  | "carbsPerServingG"
  | "priceOverrideEur.K"
  | "priceOverrideEur.S";

function NumberInput({
  name,
  label,
  unit,
  decimal,
  hint,
}: {
  name: NumberName;
  label: string;
  unit?: string;
  decimal?: boolean;
  hint?: string;
}) {
  return (
    <Controller<RecipeFormValues, NumberName>
      name={name}
      render={({ field, fieldState }) => (
        <NumberField
          label={label}
          unit={unit}
          decimal={decimal}
          hint={hint}
          value={field.value}
          onValueChange={field.onChange}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

function PriceEstimate() {
  const ingredients = useWatch<RecipeFormValues, "ingredients">({
    name: "ingredients",
  });
  const computed = formIngredients({ ingredients });
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] text-soft">
        Lasketaan valittujen tuotteiden hinnoista. Voit myös kirjoittaa oman
        arvion.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {STORE_KEYS.map((store) => {
          const estimate = estimatePrice(
            { ingredients: computed, priceOverrideEur: { K: null, S: null } },
            store,
          );
          const missing = missingProducts(
            { ingredients: computed },
            store,
          ).length;
          return (
            <NumberInput
              key={store}
              name={`priceOverrideEur.${store}`}
              label={`Oma arvio, ${store}-kauppa`}
              unit="€"
              decimal
              hint={
                estimate === null
                  ? "Ei tuotteita"
                  : `Tuotteista ${formatApproxEur(estimate)}${missing > 0 ? ` (${missing} puuttuu)` : ""}`
              }
            />
          );
        })}
      </div>
    </div>
  );
}
