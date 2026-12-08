"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "./cn";
import { Icon } from "./Icon";

export type Rating = 1 | 2 | 3 | 4 | 5;
const STEPS: readonly Rating[] = [1, 2, 3, 4, 5];

const ratingLabel = (n: number) => `${n}/5 tähteä`;

/** Read-only stars, e.g. on a recipe card. */
export function StarsDisplay({
  value,
  size = 16,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={ratingLabel(value)}
      className={cn("inline-flex items-center text-acc", className)}
    >
      {STEPS.map((n) => (
        <Icon
          key={n}
          name={n <= value ? "star" : "star-outline"}
          size={size}
          className={n <= value ? "" : "text-soft/70"}
        />
      ))}
    </span>
  );
}

type StarRatingProps = {
  value: Rating | null;
  onChange: (value: Rating | null) => void;
  /** Accessible name of the group. */
  label?: string;
  className?: string;
};

/**
 * Interactive 1–5 rating. Tapping the current value again clears it, so a rating can
 * always be removed. Arrow keys move the rating like a radio group.
 */
export function StarRating({
  value,
  onChange,
  label = "Arvosana",
  className,
}: StarRatingProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, n: Rating) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowUp"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const next = Math.min(5, Math.max(1, n + step)) as Rating;
    onChange(next);
    refs.current[next - 1]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("inline-flex", className)}
    >
      {STEPS.map((n) => {
        const active = value !== null && n <= value;
        return (
          <button
            key={n}
            ref={(el) => {
              refs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={ratingLabel(n)}
            tabIndex={value === n || (value === null && n === 1) ? 0 : -1}
            onClick={() => onChange(value === n ? null : n)}
            onKeyDown={(event) => onKeyDown(event, n)}
            className={cn(
              "grid size-11 place-items-center rounded-full transition-transform duration-150 active:scale-90",
              active ? "text-acc" : "text-soft/70 hover:text-acc",
            )}
          >
            <Icon name={active ? "star" : "star-outline"} size={28} />
          </button>
        );
      })}
    </div>
  );
}
