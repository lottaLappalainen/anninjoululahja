import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RecipeView } from "@/features/recipe/RecipeView";
import { getRecipe, getRecipes } from "@/lib/recipes";

/**
 * Every recipe is prerendered at build time; recipes added later render on first visit.
 * Cache Components needs at least one value, so an empty collection gets a placeholder
 * id that simply shows "not found".
 */
export async function generateStaticParams() {
  const ids = (await getRecipes()).map((r) => ({ id: r.id }));
  return ids.length > 0 ? ids : [{ id: "ei-reseptia-0000" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/resepti/[id]">): Promise<Metadata> {
  const recipe = await getRecipe((await params).id);
  return {
    title: recipe ? `${recipe.title} – Reseptit` : "Reseptiä ei löytynyt",
  };
}

export default async function RecipePage({
  params,
}: PageProps<"/resepti/[id]">) {
  const recipe = await getRecipe((await params).id);
  if (!recipe) notFound();
  return <RecipeView recipe={recipe} />;
}
