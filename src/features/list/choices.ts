import type { DropdownOption } from "@/components/ui";
import {
  SORT_KEYS,
  SORT_LABELS,
  WORKOUT_OPTIONS,
  type SortKey,
  type Tried,
  type Workout,
} from "@/lib/filters";
import { TRIED_LABELS, WORKOUT_LABELS } from "@/lib/labels";

/** Choices shared by the home row and the filter sheet. */
export const WORKOUT_CHOICES: DropdownOption<Workout>[] = WORKOUT_OPTIONS.map(
  (value) => ({ value, label: WORKOUT_LABELS[value] }),
);

export const TRIED_CHOICES: DropdownOption<Tried>[] = (
  ["yes", "no"] as const
).map((value) => ({ value, label: TRIED_LABELS[value] }));

export const SORT_CHOICES: DropdownOption<SortKey>[] = SORT_KEYS.map(
  (value) => ({ value, label: SORT_LABELS[value] }),
);
