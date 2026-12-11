import Link from "next/link";
import { Icon, StarsDisplay, Tag } from "@/components/ui";
import { markOpenedFromList } from "@/features/recipe/BackButton";
import { MEAL_LABELS, WORKOUT_LABELS } from "@/lib/labels";
import type { RecipeListItem } from "@/lib/listItem";
import { RecipeThumb } from "./RecipeThumb";

/** One recipe in the list. The whole card is a link to the recipe page. Rendered inside the client list. */
export function RecipeCard({
  item,
  eager,
}: {
  item: RecipeListItem;
  eager?: boolean;
}) {
  const meta = [
    item.mealTypes[0] ? MEAL_LABELS[item.mealTypes[0]] : null,
    item.totalTimeMin !== null ? `${item.totalTimeMin} min` : null,
    item.proteinPerServingG !== null
      ? `${item.nutritionEstimated ? "n. " : ""}${Math.round(item.proteinPerServingG)} g proteiinia`
      : null,
  ].filter(Boolean);

  return (
    <Link
      href={`/resepti/${item.id}`}
      onClick={() => markOpenedFromList(item.id)}
      className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3.5 rounded-card p-2.5 frosted transition-transform duration-150 active:scale-[0.985]"
    >
      <RecipeThumb id={item.id} image={item.image} eager={eager} />
      <div className="min-w-0 py-1 pr-1">
        <h2 className="mb-1 font-display text-[19px] leading-tight font-semibold">
          {item.title}
        </h2>
        {meta.length > 0 && (
          <p className="text-sm font-semibold text-soft">{meta.join(" · ")}</p>
        )}
        {(item.preWorkoutMin !== null ||
          item.postWorkout ||
          item.vegan ||
          item.cooked) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {item.preWorkoutMin !== null && (
              <Tag tone="blue">
                <Icon name="bolt" size={12} />
                {WORKOUT_LABELS[`${item.preWorkoutMin}`]}
              </Tag>
            )}
            {item.postWorkout && (
              <Tag tone="blue">
                <Icon name="bolt" size={12} />
                {WORKOUT_LABELS.post}
              </Tag>
            )}
            {item.vegan && (
              <Tag>
                <Icon name="leaf" size={12} />
                Vegaaninen
              </Tag>
            )}
            {item.cooked &&
              (item.rating !== null ? (
                <StarsDisplay value={item.rating} size={14} />
              ) : (
                <Tag>Kokeiltu</Tag>
              ))}
          </div>
        )}
      </div>
    </Link>
  );
}
