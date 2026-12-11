import { formatApproxCents } from "@/lib/format";

/** "Hinta-arvio n. 1,70 € / annos" in the facts row; nothing when there is no estimate. */
export function PriceFact({ perServing }: { perServing: number | null }) {
  if (perServing === null) return null;
  return (
    <span>
      Hinta-arvio{" "}
      <b className="font-extrabold whitespace-nowrap text-ink">
        {formatApproxCents(perServing)}
      </b>{" "}
      / annos
    </span>
  );
}
