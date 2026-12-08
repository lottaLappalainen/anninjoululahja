"use client";

import { formatApproxEur } from "@/lib/format";
import type { StoreKey } from "@/lib/schema";
import { useStorePreference } from "./storePreference";

/**
 * The price estimate in the facts row, for the store chosen in the shopping list.
 * When some products are missing (`partial`), the sum is only part of the real cost,
 * so it says so instead of looking like the full price.
 */
export function PriceFact({
  estimates,
  partial = { K: false, S: false },
}: {
  estimates: Record<StoreKey, number | null>;
  partial?: Record<StoreKey, boolean>;
}) {
  const [store] = useStorePreference();
  const value = estimates[store];
  if (value === null) return null;
  return (
    <span>
      <b className="text-ink">
        {partial[store] ? `yli ${value} €` : formatApproxEur(value)}
      </b>{" "}
      {store === "K" ? "K-kaupassa" : "S-kaupassa"}
      {partial[store] && " (osa tuotteista puuttuu)"}
    </span>
  );
}
