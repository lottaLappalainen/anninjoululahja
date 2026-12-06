"use client";

import { formatApproxEur } from "@/lib/format";
import type { StoreKey } from "@/lib/schema";
import { useStorePreference } from "./storePreference";

/** The price estimate in the facts row, for the store chosen in the shopping list. */
export function PriceFact({
  estimates,
}: {
  estimates: Record<StoreKey, number | null>;
}) {
  const [store] = useStorePreference();
  const value = estimates[store];
  if (value === null) return null;
  return (
    <span>
      <b className="text-ink">{formatApproxEur(value)}</b>{" "}
      {store === "K" ? "K-kaupassa" : "S-kaupassa"}
    </span>
  );
}
