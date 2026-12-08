import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { RecipeView } from "@/features/recipe/RecipeView";
import { getRecipe } from "@/lib/recipes";

export async function generateMetadata({
  params,
}: PageProps<"/resepti/[id]">): Promise<Metadata> {
  const recipe = await getRecipe((await params).id);
  return {
    title: recipe ? `${recipe.title} – Reseptit` : "Reseptiä ei löytynyt",
  };
}

/**
 * Rendered on each visit from the cached data layer (not prerendered), so marking cooked
 * or editing shows on the very next load; the data itself stays cached until a save.
 */
async function Recipe({ params }: Pick<PageProps<"/resepti/[id]">, "params">) {
  await connection();
  const recipe = await getRecipe((await params).id);
  if (!recipe) notFound();
  return <RecipeView recipe={recipe} />;
}

export default function RecipePage({ params }: PageProps<"/resepti/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton calm blocks={[56, 420, 260]} />}>
      <Recipe params={params} />
    </Suspense>
  );
}
