import type { Recipe } from "@/lib/schema";

type Row = Recipe["ingredients"][number];

const ingredientText = (r: Row) =>
  r.amount ? `${r.amount} ${r.name}` : r.name;

/** "Ainekset": the ingredients to buy, then pantry staples separately. */
export function IngredientList({
  ingredients,
}: {
  ingredients: Recipe["ingredients"];
}) {
  if (ingredients.length === 0) return null;
  const toBuy = ingredients.filter((i) => !i.staple);
  const staples = ingredients.filter((i) => i.staple);

  return (
    <section aria-labelledby="ainekset" className="mt-7">
      <h2 id="ainekset" className="mb-3 text-[24px]">
        Ainekset
      </h2>

      {toBuy.length > 0 && (
        <ul>
          {toBuy.map((row) => (
            <li
              key={row.id}
              className="border-t border-line py-3 font-semibold first:border-t-0"
            >
              {ingredientText(row)}
            </li>
          ))}
        </ul>
      )}

      {staples.length > 0 && (
        <>
          <h3 className="mt-4 mb-1 text-[17px] text-soft">Perustarvikkeet</h3>
          <ul>
            {staples.map((row) => (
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
    </section>
  );
}
