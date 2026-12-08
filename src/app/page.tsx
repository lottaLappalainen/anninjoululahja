import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import {
  RecipeBrowser,
  RecipeBrowserFromUrl,
} from "@/features/list/RecipeBrowser";
import { toListItem } from "@/lib/listItem";
import { getRecipes } from "@/lib/recipes";

/**
 * Home: every recipe, searchable and filterable. Rendered on each visit from the cached
 * data layer, so a change shows on the very next load (a prerendered page would be served
 * old once while regenerating). The filters live in the URL, which only the browser reads.
 */
async function RecipeList() {
  await connection();
  const items = (await getRecipes()).map(toListItem);
  return (
    <Suspense fallback={<RecipeBrowser items={items} syncUrl={false} />}>
      <RecipeBrowserFromUrl items={items} />
    </Suspense>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={<PageSkeleton title="Reseptit" blocks={[56, 120, 120, 120]} />}
    >
      <RecipeList />
    </Suspense>
  );
}
