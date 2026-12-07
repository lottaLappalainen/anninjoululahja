import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EditorSkeleton } from "@/features/editor/EditorSkeleton";
import { RecipeForm } from "@/features/editor/RecipeForm";
import { getRecipe } from "@/lib/recipes";

export async function generateMetadata({
  params,
}: PageProps<"/resepti/[id]/muokkaa">): Promise<Metadata> {
  const recipe = await getRecipe((await params).id);
  return {
    title: recipe
      ? `Muokkaa: ${recipe.title} – Reseptit`
      : "Reseptiä ei löytynyt",
  };
}

/**
 * The form makes random ids for its rows and reads drafts in the browser, so it renders
 * per visit (behind a skeleton) instead of being prerendered.
 */
async function EditForm({
  params,
}: Pick<PageProps<"/resepti/[id]/muokkaa">, "params">) {
  await connection();
  const recipe = await getRecipe((await params).id);
  if (!recipe) notFound();
  // Keyed by version, so a newer recipe (e.g. saved elsewhere) starts a fresh form.
  return <RecipeForm key={recipe.updatedAt} recipe={recipe} />;
}

export default function EditRecipePage({
  params,
}: PageProps<"/resepti/[id]/muokkaa">) {
  return (
    <Suspense fallback={<EditorSkeleton title="Muokkaa reseptiä" />}>
      <EditForm params={params} />
    </Suspense>
  );
}
