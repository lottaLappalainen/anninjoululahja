"use client";

import { useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import {
  Button,
  NumberField,
  SegmentedControl,
  Sheet,
  TextField,
  Toggle,
} from "@/components/ui";
import { formatDate } from "@/lib/format";
import {
  emptyProduct,
  isProductEmpty,
  today,
  type RecipeFormValues,
} from "@/lib/recipeForm";
import type { StoreKey } from "@/lib/schema";

const STORES = [
  { value: "K", label: "K-kauppa" },
  { value: "S", label: "S-kauppa" },
] as const;

/**
 * Everything about one ingredient that doesn't fit on its row: Perustarvike, the product
 * to buy from K-kauppa and S-kauppa, moving the row and removing it.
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
  const { control, getValues } = useFormContext<RecipeFormValues>();
  const name = useWatch({ control, name: `ingredients.${index}.name` });
  const staple = useWatch({ control, name: `ingredients.${index}.staple` });
  // Start on the store whose product needs fixing, else K.
  const [store, setStore] = useState<StoreKey>(() => {
    const p = getValues(`ingredients.${index}.products`);
    return isProductEmpty(p.K) && !isProductEmpty(p.S) ? "S" : "K";
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={name?.trim() || `Aines ${index + 1}`}
      description="Tuotteet ja muut valinnat"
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
              description="Suola, öljy ja muut, joita on yleensä kotona. Ei lasketa hintaan."
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />

        {staple ? (
          <p className="rounded-field bg-main-soft/60 px-3.5 py-3 text-[15px] font-semibold text-soft">
            Perustarvikkeelle ei valita tuotteita.
          </p>
        ) : (
          <section aria-label="Tuotteet" className="flex flex-col gap-3">
            <SegmentedControl
              label="Kauppa"
              options={STORES}
              value={store}
              onChange={setStore}
            />
            <ProductFields key={store} index={index} store={store} />
          </section>
        )}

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

function ProductFields({ index, store }: { index: number; store: StoreKey }) {
  const { register, control, setValue, formState } =
    useFormContext<RecipeFormValues>();
  const path = `ingredients.${index}.products.${store}` as const;
  const checkedAt = useWatch({ control, name: `${path}.priceCheckedAt` });
  const errors = formState.errors.ingredients?.[index]?.products?.[store];
  const storeName = store === "K" ? "K-kaupasta" : "S-kaupasta";

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label="Tuotteen nimi"
        placeholder={`Tuote ${storeName}`}
        error={errors?.name?.message}
        {...register(`${path}.name`)}
      />
      <TextField
        label="Linkki"
        optional
        type="url"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        placeholder="Liitä tuotesivun osoite"
        error={errors?.url?.message}
        {...register(`${path}.url`)}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Pakkauskoko"
          optional
          placeholder="esim. 270 g"
          error={errors?.packageSize?.message}
          {...register(`${path}.packageSize`)}
        />
        <Controller
          control={control}
          name={`${path}.priceEur`}
          render={({ field }) => (
            <NumberField
              label="Hinta"
              decimal
              unit="€"
              placeholder="0,00"
              value={field.value}
              error={errors?.priceEur?.message}
              onValueChange={(value) => {
                field.onChange(value);
                setValue(
                  `${path}.priceCheckedAt`,
                  value === null ? null : today(),
                  {
                    shouldDirty: true,
                  },
                );
              }}
            />
          )}
        />
      </div>
      {checkedAt && (
        <p className="text-sm text-soft">
          Hinta tarkistettu {formatDate(checkedAt)}
        </p>
      )}
      <Button
        variant="ghost"
        icon="close"
        onClick={() => setValue(path, emptyProduct(), { shouldDirty: true })}
      >
        Tyhjennä tuote
      </Button>
    </div>
  );
}
