"use client";

import { useFieldArray, useFormContext } from "react-hook-form";
import { Button, IconButton } from "@/components/ui";
import type { RecipeFormValues } from "@/lib/recipeForm";
import { LIMITS } from "@/lib/schema";
import { textControl } from "./controls";

/** "Ohje": numbered steps; add, remove and move up or down. */
export function StepsEditor() {
  const { register, control, formState } = useFormContext<RecipeFormValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "steps",
  });
  const errors = formState.errors.steps;

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {fields.map((field, index) => {
          const error = errors?.[index]?.text?.message;
          return (
            <li key={field.id} className="flex gap-2">
              <span
                aria-hidden="true"
                className="mt-2.5 grid size-8 flex-none place-items-center rounded-full bg-main-soft font-display text-[15px] font-semibold text-acc"
              >
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <textarea
                  aria-label={`Vaihe ${index + 1}`}
                  aria-invalid={error ? true : undefined}
                  rows={2}
                  placeholder={index === 0 ? "Mitä tehdään ensin?" : ""}
                  className={`${textControl} [field-sizing:content] min-h-20 w-full resize-y px-3.5 py-2.5 leading-normal`}
                  {...register(`steps.${index}.text`)}
                />
                {error && (
                  <p className="text-sm font-bold text-danger">{error}</p>
                )}
                <div className="flex justify-end gap-1">
                  <IconButton
                    icon="chevronUp"
                    label={`Siirrä vaihe ${index + 1} ylös`}
                    variant="ghost"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  />
                  <IconButton
                    icon="chevronDown"
                    label={`Siirrä vaihe ${index + 1} alas`}
                    variant="ghost"
                    disabled={index === fields.length - 1}
                    onClick={() => move(index, index + 1)}
                  />
                  <IconButton
                    icon="trash"
                    label={`Poista vaihe ${index + 1}`}
                    variant="ghost"
                    onClick={() => remove(index)}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        icon="plus"
        disabled={fields.length >= LIMITS.stepsMax}
        onClick={() => append({ text: "" })}
      >
        Lisää vaihe
      </Button>
    </div>
  );
}
