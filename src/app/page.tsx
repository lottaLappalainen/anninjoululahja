import { Suspense } from "react";
import {
  RecipeBrowser,
  RecipeBrowserFromUrl,
} from "@/features/list/RecipeBrowser";
import { toListItem } from "@/lib/listItem";
import { getRecipes } from "@/lib/recipes";

/**
 * Home: every recipe, searchable and filterable. Recipes come from the cached data
 * layer; the filters live in the URL, which only the browser reads.
 */
export default async function Home() {
  const items = (await getRecipes()).map(toListItem);
  return (
    <Suspense fallback={<RecipeBrowser items={items} syncUrl={false} />}>
      <RecipeBrowserFromUrl items={items} />
    </Suspense>
  );
}
