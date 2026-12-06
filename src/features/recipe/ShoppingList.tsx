"use client";

import { Icon, SegmentedControl, type Segment } from "@/components/ui";
import { formatApproxEur, formatDate, formatEur } from "@/lib/format";
import {
  hasStoreData,
  productText,
  shoppingView,
  STORE_LABELS,
  STORE_SITES,
  type ShoppingRow,
} from "@/lib/recipeView";
import type { Recipe, StoreKey } from "@/lib/schema";
import { useStorePreference } from "./storePreference";

const STORES: Segment<StoreKey>[] = [
  { value: "K", label: STORE_LABELS.K },
  { value: "S", label: STORE_LABELS.S },
];

const ingredientText = (r: ShoppingRow) =>
  r.amount ? `${r.amount} ${r.name}` : r.name;

/**
 * Ingredients as a shopping list for the chosen store: product, package size, price
 * and a link to the store's page; staples separately; the estimated total at the end.
 * A recipe with no store data at all gets a plain ingredient list.
 */
export function ShoppingList({
  recipe,
}: {
  recipe: Pick<Recipe, "ingredients" | "priceOverrideEur">;
}) {
  const [store, setStore] = useStorePreference();
  if (recipe.ingredients.length === 0) return null;

  const withStores = hasStoreData(recipe);
  const view = shoppingView(recipe, store);

  return (
    <section aria-labelledby="ainekset" className="mt-7">
      <h2 id="ainekset" className="mb-3 text-[24px]">
        Ainekset
      </h2>

      {withStores && (
        <SegmentedControl
          label="Kauppa"
          options={STORES}
          value={store}
          onChange={setStore}
          className="mb-2"
        />
      )}

      {view.rows.length > 0 && (
        <ul>
          {view.rows.map((row) => (
            <li
              key={row.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-t border-line py-3 first:border-t-0"
            >
              <span className="font-semibold">{ingredientText(row)}</span>
              {withStores && row.product && (
                <span className="self-start font-extrabold whitespace-nowrap">
                  {formatEur(row.product.priceEur)}
                </span>
              )}
              {withStores && <ProductLine row={row} store={store} />}
            </li>
          ))}
        </ul>
      )}

      {view.staples.length > 0 && (
        <>
          <h3 className="mt-4 mb-1 text-[17px] text-soft">Perustarvikkeet</h3>
          <ul>
            {view.staples.map((row) => (
              <li
                key={row.id}
                className="border-t border-line py-2.5 font-semibold first:border-t-0"
              >
                {ingredientText(row)}
              </li>
            ))}
          </ul>
        </>
      )}

      {withStores && <Total view={view} store={store} />}
    </section>
  );
}

function ProductLine({ row, store }: { row: ShoppingRow; store: StoreKey }) {
  const p = row.product;
  if (!p) {
    return (
      <span className="col-span-2 text-sm text-soft italic">
        Ei tuotetta valittu
      </span>
    );
  }
  const text = productText(p);
  if (!p.url) {
    return (
      <span className="col-span-2 text-sm font-semibold text-soft">{text}</span>
    );
  }
  return (
    <a
      href={p.url}
      target="_blank"
      rel="noopener noreferrer"
      className="col-span-2 inline-flex items-start gap-1.5 justify-self-start text-sm font-semibold text-soft underline decoration-line-strong underline-offset-3 hover:text-ink"
    >
      <span>{text}</span>
      <Icon name="external" size={14} className="mt-0.5 flex-none" />
      <span className="sr-only">
        (avautuu {STORE_SITES[store]} sivulle uuteen välilehteen)
      </span>
    </a>
  );
}

function Total({
  view,
  store,
}: {
  view: ReturnType<typeof shoppingView>;
  store: StoreKey;
}) {
  if (view.estimate === null) {
    return (
      <p className="mt-3 rounded-field bg-main-soft/70 px-4 py-3 text-sm font-semibold text-soft">
        {store === "K" ? "K-kaupan" : "S-kaupan"} tuotteita ei ole vielä
        valittu, joten hinta-arviota ei ole.
      </p>
    );
  }
  const notes = view.overridden
    ? ["Hinta-arvio on asetettu käsin."]
    : [
        view.checkedAt
          ? `Hinnat tarkistettu ${formatDate(view.checkedAt)}.`
          : null,
        view.missing > 0
          ? `Arviosta puuttuu ${view.missing} ${view.missing === 1 ? "ainesosa" : "ainesosaa"}.`
          : null,
      ].filter((n): n is string => n !== null);

  return (
    <div className="mt-2 border-t-2 border-main pt-3">
      <p className="flex items-baseline justify-between gap-3 text-[17px] font-extrabold">
        <span>Arvio yhteensä</span>
        <span>{formatApproxEur(view.estimate)}</span>
      </p>
      {notes.map((n) => (
        <p key={n} className="mt-1 text-sm font-semibold text-soft">
          {n}
        </p>
      ))}
    </div>
  );
}
