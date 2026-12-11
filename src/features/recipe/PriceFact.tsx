import { formatApproxEur } from "@/lib/format";

/** "Hinta-arvio n. 6 €" in the facts row; nothing when there is no estimate. */
export function PriceFact({ estimate }: { estimate: number | null }) {
  if (estimate === null) return null;
  return (
    <span>
      Hinta-arvio <b className="text-ink">{formatApproxEur(estimate)}</b>
    </span>
  );
}
