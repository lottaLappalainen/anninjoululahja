"use client";

import { MotionConfig, Reorder, useDragControls } from "motion/react";
import { useState, type KeyboardEvent } from "react";
import {
  useFieldArray,
  useFormContext,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { Button, cn, Icon } from "@/components/ui";
import { formatEur } from "@/lib/format";
import {
  emptyIngredient,
  isProductEmpty,
  type IngredientFormValues,
  type RecipeFormValues,
} from "@/lib/recipeForm";
import { LIMITS, STORE_KEYS } from "@/lib/schema";
import { textControl } from "./controls";
import { IngredientSheet } from "./IngredientSheet";

/**
 * Where an item moved, given the order before and after one drag step.
 * Returns null when nothing moved.
 */
export function findMove(
  before: readonly string[],
  after: readonly string[],
): { from: number; to: number } | null {
  let first = 0;
  while (first < before.length && before[first] === after[first]) first++;
  if (first === before.length) return null;
  let last = before.length - 1;
  while (last > first && before[last] === after[last]) last--;
  // Either the item at `last` moved up to `first`, or the item at `first` moved down.
  return after[first] === before[last]
    ? { from: last, to: first }
    : { from: first, to: last };
}

/** "Ainekset": rows of amount + ingredient; the ⋯ button opens products and more. */
export function IngredientsEditor() {
  const { control } = useFormContext<RecipeFormValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "ingredients",
  });
  const [open, setOpen] = useState<number | null>(null);

  const addRow = () =>
    append(emptyIngredient(), {
      focusName: `ingredients.${fields.length}.amount`,
    });

  return (
    <div className="flex flex-col gap-3">
      <div
        aria-hidden="true"
        className="flex gap-1.5 pl-10 text-sm font-bold text-soft"
      >
        <span className="w-[72px] flex-none sm:w-[86px]">Määrä</span>
        <span>Aines</span>
      </div>
      {/* Reduce Motion: rows still follow the finger, but others jump instead of gliding. */}
      <MotionConfig reducedMotion="user">
        <Reorder.Group
          as="ol"
          axis="y"
          values={fields.map((f) => f.id)}
          onReorder={(ids) => {
            const m = findMove(
              fields.map((f) => f.id),
              ids,
            );
            if (m) move(m.from, m.to);
          }}
          className="flex flex-col gap-2.5"
        >
          {fields.map((field, index) => (
            <IngredientRow
              key={field.id}
              rowKey={field.id}
              index={index}
              isLast={index === fields.length - 1}
              onAddRow={addRow}
              onOpen={() => setOpen(index)}
            />
          ))}
        </Reorder.Group>
      </MotionConfig>

      <Button
        variant="secondary"
        icon="plus"
        disabled={fields.length >= LIMITS.ingredientsMax}
        onClick={addRow}
      >
        Lisää aines
      </Button>

      {open !== null && open < fields.length && (
        <IngredientSheet
          index={open}
          count={fields.length}
          onClose={() => setOpen(null)}
          onMove={(to) => {
            move(open, to);
            setOpen(to);
          }}
          onRemove={() => {
            setOpen(null);
            remove(open);
          }}
        />
      )}
    </div>
  );
}

function IngredientRow({
  rowKey,
  index,
  isLast,
  onAddRow,
  onOpen,
}: {
  rowKey: string;
  index: number;
  isLast: boolean;
  onAddRow: () => void;
  onOpen: () => void;
}) {
  const { register, control, formState } = useFormContext<RecipeFormValues>();
  const row = useWatch({ control, name: `ingredients.${index}` });
  const drag = useDragControls();
  const errors = formState.errors.ingredients?.[index];
  const productError = Boolean(errors?.products);
  const label = row?.name.trim() || `Aines ${index + 1}`;

  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (isLast) onAddRow();
  };

  return (
    <Reorder.Item
      as="li"
      value={rowKey}
      dragListener={false}
      dragControls={drag}
      className="relative rounded-field bg-white/55"
    >
      <div className="flex items-start gap-1.5 p-1.5">
        <button
          type="button"
          aria-label={`Siirrä: ${label} (vedä)`}
          title="Vedä siirtääksesi"
          onPointerDown={(e) => drag.start(e)}
          className="mt-1 grid h-10 w-7 flex-none cursor-grab touch-none place-items-center rounded-lg text-soft active:cursor-grabbing"
        >
          <Icon name="drag" size={18} />
        </button>
        <input
          aria-label={`Määrä, rivi ${index + 1}`}
          placeholder="200 g"
          enterKeyHint="next"
          className={cn(
            textControl,
            "min-h-12 w-[72px] flex-none px-2.5 sm:w-[86px]",
          )}
          {...register(`ingredients.${index}.amount`)}
        />
        <div className="min-w-0 flex-1">
          <input
            aria-label={`Aines, rivi ${index + 1}`}
            aria-invalid={errors?.name ? true : undefined}
            placeholder={index === 0 ? "tofua" : "aines"}
            enterKeyHint={isLast ? "enter" : "next"}
            onKeyDown={onNameKeyDown}
            className={cn(textControl, "min-h-12 w-full px-3.5")}
            {...register(`ingredients.${index}.name`)}
          />
        </div>
        <button
          type="button"
          aria-label={`Tuotteet ja muut valinnat: ${label}`}
          aria-haspopup="dialog"
          data-invalid={productError || undefined}
          onClick={onOpen}
          className={cn(
            "grid size-12 flex-none place-items-center rounded-field text-ink frosted",
            productError && "border-danger text-danger",
          )}
        >
          <Dots />
        </button>
      </div>
      <RowSummary row={row} errors={errors} />
    </Reorder.Item>
  );
}

function RowSummary({
  row,
  errors,
}: {
  row: IngredientFormValues | undefined;
  errors: FieldErrors<IngredientFormValues> | undefined;
}) {
  if (!row) return null;
  const parts: string[] = [];
  if (row.staple) parts.push("Perustarvike");
  else {
    for (const store of STORE_KEYS) {
      const p = row.products[store];
      if (isProductEmpty(p)) continue;
      parts.push(
        `${store}: ${p.name.trim() || "tuote"}${p.priceEur !== null && Number.isFinite(p.priceEur) ? ` ${formatEur(p.priceEur)}` : ""}`,
      );
    }
  }
  const nameError = errors?.name?.message;
  const productError = errors?.products
    ? "Tarkista tuotteen tiedot (⋯)."
    : null;
  if (parts.length === 0 && !nameError && !productError) return null;
  return (
    <div className="flex flex-col gap-0.5 px-3 pb-2 pl-10 text-sm">
      {parts.length > 0 && (
        <p className="truncate font-semibold text-soft">{parts.join(" · ")}</p>
      )}
      {nameError && <p className="font-bold text-danger">{nameError}</p>}
      {productError && <p className="font-bold text-danger">{productError}</p>}
    </div>
  );
}

function Dots() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <circle cx="19" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}
