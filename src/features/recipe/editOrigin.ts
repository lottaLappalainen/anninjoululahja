const KEY = "reseptit:muokkaus-reseptista";

/** Called when "Muokkaa" is tapped on a recipe page. */
export function markEditFromRecipe(id: string) {
  try {
    sessionStorage.setItem(KEY, id);
  } catch {
    // Without sessionStorage the editor simply replaces itself with the recipe page.
  }
}

/**
 * True (once) when the editor for `id` was opened from that recipe's page, so saving
 * can go back in history instead of adding another recipe page on top.
 */
export function takeEditOrigin(id: string): boolean {
  try {
    const match = sessionStorage.getItem(KEY) === id;
    sessionStorage.removeItem(KEY);
    return match;
  } catch {
    return false;
  }
}
