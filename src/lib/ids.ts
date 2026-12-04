const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** Random lowercase letters and digits from a cryptographic source. */
export function randomId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/** "Kana-pestopasta äidin tapaan" → "kana-pestopasta-aidin-tapaan". Finnish ä/ö/å map to a/o/a. */
export function slugify(title: string, maxLength = 120): string {
  const slug = title
    .toLocaleLowerCase("fi")
    .replace(/[äå]/g, "a")
    .replace(/ö/g, "o")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, maxLength)
    .replace(/^-+|-+$/g, "");
  return slug || "resepti";
}

/** A new recipe id: slug of the title + "-" + 4 random characters. Ids never change after creation. */
export function newRecipeId(title: string): string {
  return `${slugify(title)}-${randomId(4)}`;
}

/** A new ingredient id, unique enough within one recipe. */
export function newIngredientId(): string {
  return `i${randomId(7)}`;
}
