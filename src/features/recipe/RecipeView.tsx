import Image from "next/image";
import Link from "next/link";
import { CalmMode } from "@/components/ocean";
import { buttonClasses, Icon, StarsDisplay, Tag } from "@/components/ui";
import { BowlArt, paletteFor } from "@/features/list/RecipeThumb";
import { estimatePrice } from "@/lib/derive";
import { MEAL_LABELS } from "@/lib/labels";
import { recipeFacts } from "@/lib/recipeView";
import type { Recipe } from "@/lib/schema";
import { BackButton } from "./BackButton";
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

  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col pt-safe px-safe pb-[calc(16vh+48px)]">
      <CalmMode />

      <nav
        aria-label="Reseptin toiminnot"
        className="flex items-center justify-between gap-3 pt-2 pb-3"
      >
        <BackButton id={recipe.id} />
        <Link
          href={`/resepti/${recipe.id}/muokkaa`}
          className={buttonClasses({ variant: "secondary" })}
        >
          <Icon name="edit" size={18} />
          Muokkaa
        </Link>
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
              <PriceFact estimates={estimates} />
            </p>
          )}

          {recipe.cooked && (
            <p className="mt-4 flex items-center gap-2.5">
              <Tag>
                <Icon name="check" size={13} />
                Kokattu
              </Tag>
              {recipe.rating !== null && (
                <StarsDisplay value={recipe.rating} size={18} />
              )}
            </p>
          )}

          <ShoppingList
            recipe={{
              ingredients: recipe.ingredients,
              priceOverrideEur: recipe.priceOverrideEur,
            }}
          />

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

          {recipe.source && <Source source={recipe.source} />}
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
  if (
    meals.length === 0 &&
    !recipe.vegan &&
    !recipe.preWorkout &&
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
      {recipe.preWorkout && (
        <li>
          <Tag>
            <Icon name="bolt" size={12} />
            Treeniä ennen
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

function Source({ source }: { source: NonNullable<Recipe["source"]> }) {
  return (
    <p className="mt-8 text-sm font-semibold text-soft">
      Lähde:{" "}
      {source.url ? (
        <a
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-line-strong underline-offset-3 hover:text-ink"
        >
          {source.name}
        </a>
      ) : (
        source.name
      )}
    </p>
  );
}
