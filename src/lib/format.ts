const eur = new Intl.NumberFormat("fi-FI", { style: "currency", currency: "EUR" });
const wholeNumber = new Intl.NumberFormat("fi-FI", { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("fi-FI", { day: "numeric", month: "numeric", year: "numeric" });

/** 3.49 → "3,49 €" (with a no-break space before €, as Finnish typesetting expects). */
export function formatEur(value: number): string {
  return eur.format(value);
}

/** 14.2 → "n. 14 €": a rounded estimate. */
export function formatApproxEur(value: number): string {
  return `n. ${wholeNumber.format(Math.round(value))} €`;
}

/** 1.73 → "n. 1,70 €": a small estimate, rounded to 10 cents. */
export function formatApproxCents(value: number): string {
  return `n. ${eur.format(Math.round(value * 10) / 10)}`;
}

/** "2026-12-04" or an ISO time → "4.12.2026". A plain date is read as a calendar date, not shifted by time zone. */
export function formatDate(value: string): string {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(value);
  return date.format(d);
}

/**
 * Reads a number typed on a Finnish keyboard: "3,49", "3.49", " 1 234,5 ".
 * Returns null for empty or invalid input.
 */
export function parseDecimal(input: string): number | null {
  const cleaned = input.trim().replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}
