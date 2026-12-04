import type { HTMLAttributes } from "react";
import { cn } from "./cn";

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** Inner padding; "none" for cards with a full-bleed photo. */
  padding?: "none" | "sm" | "md";
};

const paddings = { none: "", sm: "p-2.5", md: "p-4 sm:p-5" };

/** Frosted white card: text never sits directly on the moving ocean. */
export function Card({ padding = "md", className, ...rest }: CardProps) {
  return (
    <div
      className={cn("rounded-card frosted", paddings[padding], className)}
      {...rest}
    />
  );
}
