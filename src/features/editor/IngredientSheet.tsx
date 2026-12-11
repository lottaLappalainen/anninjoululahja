"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Button, Sheet, Toggle } from "@/components/ui";
import type { RecipeFormValues } from "@/lib/recipeForm";

/**
 * Everything about one ingredient that doesn't fit on its row: Perustarvike, moving the
 * row and removing it.
 */
export function IngredientSheet({
  index,
  count,
  onClose,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  onClose: () => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { control } = useFormContext<RecipeFormValues>();
  const name = useWatch({ control, name: `ingredients.${index}.name` });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={name?.trim() || `Aines ${index + 1}`}
      description="Muut valinnat"
      footer={
        <Button fullWidth onClick={onClose}>
          Valmis
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <Controller
          control={control}
          name={`ingredients.${index}.staple`}
          render={({ field }) => (
            <Toggle
              label="Perustarvike"
              description="Suola, öljy ja muut, joita on yleensä kotona. Ei lasketa hinta-arvioon."
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />

        <div className="flex gap-2">
          <Button
            variant="secondary"
            icon="chevronUp"
            fullWidth
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
          >
            Ylös
          </Button>
          <Button
            variant="secondary"
            icon="chevronDown"
            fullWidth
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
          >
            Alas
          </Button>
        </div>
        <Button variant="danger" icon="trash" onClick={onRemove}>
          Poista aines
        </Button>
      </div>
    </Sheet>
  );
}
