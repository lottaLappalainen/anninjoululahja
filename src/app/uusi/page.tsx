import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { EditorSkeleton } from "@/features/editor/EditorSkeleton";
import { RecipeForm } from "@/features/editor/RecipeForm";

export const metadata: Metadata = { title: "Uusi resepti – Reseptit" };

/** The form makes random ids for its rows, so it renders per visit, not at build time. */
async function NewRecipeForm() {
  await connection();
  return <RecipeForm recipe={null} />;
}

export default function NewRecipePage() {
  return (
    <Suspense fallback={<EditorSkeleton title="Uusi resepti" />}>
      <NewRecipeForm />
    </Suspense>
  );
}
