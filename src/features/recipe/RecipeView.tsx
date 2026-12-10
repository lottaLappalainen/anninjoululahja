import Image from "next/image";
import { CalmMode } from "@/components/ocean";
import { buttonClasses, Icon, Tag } from "@/components/ui";
import { BowlArt, paletteFor } from "@/features/list/RecipeThumb";
import { cookStateOf } from "@/lib/cookLog";
import { estimatePrice, priceIsComplete } from "@/lib/derive";
import { MEAL_LABELS, PRE_WORKOUT_TAGS, WORKOUT_LABELS } from "@/lib/labels";
import { recipeFacts } from "@/lib/recipeView";
import { isPostWorkout, type Recipe } from "@/lib/schema";
import { BackButton } from "./BackButton";
import { CookedPanel } from "./CookedPanel";
import { EditLink } from "./EditLink";
import { PriceFact } from "./PriceFact";
import { ShoppingList } from "./ShoppingList";
import { Steps } from "./Steps";
import { WakeLockToggle } from "./WakeLockToggle";

/** The whole recipe page: photo, facts, shopping list for K or S, steps and notes. */
export function RecipeView({ recipe }: { recipe: Recipe }) {
  const facts = recipeFacts(recipe);
  const estimates = {
    K: estimatePrice(recipe, "K"),
    S: estimatePrice(recipe, "S"),
  };
  const partial = {
    K: !priceIsComplete(recipe, "K"),
    S: !priceIsComplete(recipe, "S"),
  };
  const noInstructions =
    recipe.ingredients.length === 0 && recipe.steps.length === 0;

  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe pb-[calc(16vh+48px)]">
      <CalmMode />

      <nav
        aria-label="Reseptin toiminnot"
        className="flex items-center justify-between gap-3 pt-2 pb-3"
      >
        <BackButton id={recipe.id} />
        <EditLink id={recipe.id} />
      </nav>

      <article className="overflow-hidden rounded-sheet frosted">
        <Hero recipe={recipe} />

        <div className="px-[18px] pt-[18px] pb-6">
          <h1 className="text-[clamp(30px,8vw,38px)] leading-[1.08]">
            {recipe.title}
          </h1>

          <Tags recipe={recipe} />

          {(facts.length > 0 ||
            estimates.K !== null ||
            estimates.S !== null) && (
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[15px] font-semibold text-soft">
              {facts.map((f) => (
                <span key={f.value + f.label}>
                  <b className="font-extrabold whitespace-nowrap text-ink">
                    {f.value}
                  </b>
                  {f.label && ` ${f.label}`}
                </span>
              ))}
              <PriceFact estimates={estimates} partial={partial} />
            </p>
          )}

          <CookedPanel
            key={recipe.id}
            id={recipe.id}
            initial={cookStateOf(recipe)}
          />

          <ShoppingList
            recipe={{
              ingredients: recipe.ingredients,
              priceOverrideEur: recipe.priceOverrideEur,
            }}
          />

          {noInstructions && <NoInstructions source={recipe.source} />}

          <Steps steps={recipe.steps} />
          {recipe.steps.length > 0 && <WakeLockToggle />}

          {recipe.notes.trim() && (
            <section aria-labelledby="muistiinpanot" className="mt-8">
              <h2 id="muistiinpanot" className="mb-2 text-[24px]">
                Muistiinpanot
              </h2>
              <p className="leading-relaxed whitespace-pre-line">
                {recipe.notes}
              </p>
            </section>
          )}

          {recipe.source && (
            <Source source={recipe.source} showLink={!noInstructions} />
          )}
        </div>
      </article>
    </main>
  );
}

function Hero({ recipe }: { recipe: Recipe }) {
  if (recipe.image) {
    return (
      <div className="relative aspect-[4/3] bg-main-soft">
        <Image
          src={recipe.image}
          alt=""
          fill
          preload
          sizes="(max-width: 520px) 100vw, 520px"
          className="object-cover"
        />
      </div>
    );
  }
  const [from, to] = paletteFor(recipe.id);
  return (
    <div
      aria-hidden="true"
      className="grid h-[170px] place-items-center"
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <BowlArt size={120} />
    </div>
  );
}

function Tags({ recipe }: { recipe: Recipe }) {
  const meals = recipe.mealTypes.map((m) => MEAL_LABELS[m]);
  const post = isPostWorkout(recipe.proteinPerServingG);
  if (
    meals.length === 0 &&
    !recipe.vegan &&
    recipe.preWorkoutMin === null &&
    !post &&
    recipe.tags.length === 0
  ) {
    return null;
  }
  return (
    <ul aria-label="Tunnisteet" className="mt-3 flex flex-wrap gap-1.5">
      {meals.map((m) => (
        <li key={m}>
          <Tag>{m}</Tag>
        </li>
      ))}
      {recipe.preWorkoutMin !== null && (
        <li>
          <Tag>
            <Icon name="bolt" size={12} />
            {PRE_WORKOUT_TAGS[recipe.preWorkoutMin]}
          </Tag>
        </li>
      )}
      {post && (
        <li>
          <Tag>
            <Icon name="bolt" size={12} />
            {WORKOUT_LABELS.post}
          </Tag>
        </li>
      )}
      {recipe.vegan && (
        <li>
          <Tag>
            <Icon name="leaf" size={12} />
            Vegaaninen
          </Tag>
        </li>
      )}
      {recipe.tags.map((t) => (
        <li key={t}>
          <Tag className="bg-white/75 text-soft">{t}</Tag>
        </li>
      ))}
    </ul>
  );
}

/**
 * For a recipe that has no ingredients or steps yet (e.g. imported as a link only):
 * a clear way to the original instructions instead of an empty page.
 */
export function NoInstructions({ source }: { source: Recipe["source"] }) {
  return (
    <section
      aria-labelledby="ohje-puuttuu"
      className="mt-7 rounded-field bg-main-soft/60 px-4 py-4"
    >
      <h2 id="ohje-puuttuu" className="text-[22px]">
        Ohje
      </h2>
      <p className="mt-1 font-semibold text-soft">
        {source?.url
          ? "Tämän reseptin ainekset ja ohje löytyvät alkuperäiseltä sivulta."
          : "Aineksia ja ohjetta ei ole vielä lisätty. Voit lisätä ne kohdasta Muokkaa."}
      </p>
      {source?.url && (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ className: "mt-3" })}
        >
          Avaa alkuperäinen ohje
          <Icon name="external" size={18} />
          <span className="sr-only"> (avautuu uuteen välilehteen)</span>
        </a>
      )}
    </section>
  );
}

/**
 * Where the recipe comes from. With a link, a clear button to the original recipe,
 * unless the page already shows one (NoInstructions), then just the name.
 */
export function Source({
  source,
  showLink = true,
}: {
  source: NonNullable<Recipe["source"]>;
  showLink?: boolean;
}) {
  return (
    <section aria-label="Lähde" className="mt-8">
      <p className="text-sm font-semibold text-soft">Lähde: {source.name}</p>
      {showLink && source.url && (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({
            variant: "secondary",
            fullWidth: true,
            className: "mt-2",
          })}
        >
          Avaa alkuperäinen resepti
          <Icon name="external" size={18} />
          <span className="sr-only"> (avautuu uuteen välilehteen)</span>
        </a>
      )}
    </section>
  );
}
