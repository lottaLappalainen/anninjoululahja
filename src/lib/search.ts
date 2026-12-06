/**
 * Finnish-aware text normalisation for search: lower case with Finnish rules, trimmed,
 * single spaces. å, ä and ö are kept: they are separate letters in Finnish.
 */
export function normalizeSearch(text: string): string {
  return text.toLocaleLowerCase("fi").trim().replace(/\s+/g, " ");
}

/** Builds the text a recipe is searched by (title, ingredients, tags, meal type names). */
export function buildSearchText(
  parts: Array<string | null | undefined>,
): string {
  return normalizeSearch(parts.filter(Boolean).join(" "));
}

/** Every word of the query must appear somewhere in the text (AND). Empty query matches all. */
export function matchesSearch(searchText: string, query: string): boolean {
  const words = normalizeSearch(query).split(" ").filter(Boolean);
  return words.every((word) => searchText.includes(word));
}
