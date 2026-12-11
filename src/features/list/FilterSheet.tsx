"use client";

import type { ReactNode } from "react";
import { Button, Chip, SegmentedControl, Sheet } from "@/components/ui";
import {
  PROTEIN_STEPS,
  RATING_STEPS,
  TIME_STEPS,
  countActiveFilters,
  type FilterState,
  type Tried,
} from "@/lib/filters";
import { MEAL_LABELS, resultLabel } from "@/lib/labels";
import { MEAL_TYPES } from "@/lib/schema";
import { TRIED_CHOICES, WORKOUT_CHOICES } from "./choices";

/** The segmented control needs a value for "all"; the filter state uses null. */
const ALL = "all";
const TRIED_SEGMENTS = [
  { value: ALL, label: "Kaikki" },
  ...TRIED_CHOICES,
] as const;

type FilterSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: FilterState;
  onChange: (next: FilterState) => void;
  onClear: () => void;
  resultCount: number;
};

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-display text-lg font-semibold">
        {title}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** Choosing the same option again clears a single-choice filter. */
const toggleValue = <T,>(current: T | null, value: T): T | null =>
  current === value ? null : value;

/** All filters in one bottom sheet. Changes apply at once; the button just closes it. */
export function FilterSheet({
  open,
  onOpenChange,
  state,
  onChange,
  onClear,
  resultCount,
}: FilterSheetProps) {
  const set = (patch: Partial<FilterState>) => onChange({ ...state, ...patch });

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Suodattimet"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClear}
            disabled={countActiveFilters(state) === 0}
          >
            Tyhjennä
          </Button>
          <Button fullWidth onClick={() => onOpenChange(false)}>
            {resultCount === 0
              ? "Ei osumia"
              : `Näytä ${resultLabel(resultCount)}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Group title="Treeni">
          {WORKOUT_CHOICES.map((choice) => (
            <Chip
              tone="blue"
              key={choice.value}
              icon="bolt"
              pressed={state.workout === choice.value}
              onPressedChange={() =>
                set({ workout: toggleValue(state.workout, choice.value) })
              }
            >
              {choice.label}
            </Chip>
          ))}
        </Group>

        <Group title="Kokeiltu">
          <SegmentedControl
            label="Kokeiltu"
            className="w-full"
            options={TRIED_SEGMENTS}
            value={state.tried ?? ALL}
            onChange={(v) => set({ tried: v === ALL ? null : (v as Tried) })}
          />
        </Group>

        <Group title="Ruokavalio">
          <Chip
            icon="leaf"
            pressed={state.vegan}
            onPressedChange={(v) => set({ vegan: v })}
          >
            Vegaaninen
          </Chip>
        </Group>

        <Group title="Ateria">
          {MEAL_TYPES.map((meal) => (
            <Chip
              key={meal}
              pressed={state.meals.includes(meal)}
              onPressedChange={(on) =>
                set({
                  meals: on
                    ? [...state.meals, meal]
                    : state.meals.filter((m) => m !== meal),
                })
              }
            >
              {MEAL_LABELS[meal]}
            </Chip>
          ))}
        </Group>

        <Group title="Proteiini / annos">
          {PROTEIN_STEPS.map((g) => (
            <Chip
              key={g}
              pressed={state.protein === g}
              onPressedChange={() =>
                set({ protein: toggleValue(state.protein, g) })
              }
            >
              {g} g+
            </Chip>
          ))}
        </Group>

        <Group title="Valmistusaika">
          {TIME_STEPS.map((min) => (
            <Chip
              key={min}
              pressed={state.time === min}
              onPressedChange={() =>
                set({ time: toggleValue(state.time, min) })
              }
            >
              Alle {min} min
            </Chip>
          ))}
        </Group>

        <Group title="Arvosana">
          {RATING_STEPS.map((stars) => (
            <Chip
              key={stars}
              icon="star"
              pressed={state.rating === stars}
              onPressedChange={() =>
                set({ rating: toggleValue(state.rating, stars) })
              }
              aria-label={
                stars === 5 ? "5 tähteä" : `${stars} tähteä tai enemmän`
              }
            >
              {stars === 5 ? "5" : `${stars}+`}
            </Chip>
          ))}
        </Group>
      </div>
    </Sheet>
  );
}
