"use client";

import { useId, type ReactNode } from "react";
import { cn } from "./cn";

type ToggleProps = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  description?: string;
  /** Optional icon or mark before the label. */
  leading?: ReactNode;
  className?: string;
};

/** On/off switch as a full-width row, so the whole row is the touch target. */
export function Toggle({
  label,
  checked,
  onCheckedChange,
  description,
  leading,
  className,
}: ToggleProps) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={description ? `${id}-desc` : undefined}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 rounded-field px-1 py-2 text-left",
        className,
      )}
    >
      {leading && <span className="flex-none text-acc">{leading}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={`${id}-label`} className="font-bold text-ink">
          {label}
        </span>
        {description && (
          <span id={`${id}-desc`} className="text-sm text-soft">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative h-[31px] w-[51px] flex-none rounded-full transition-colors duration-200",
          // Off: a darker edge, so "off" is visible without telling colours apart.
          checked
            ? "bg-main"
            : "bg-[#f3d5e3] shadow-[inset_0_0_0_1.5px_rgb(143_76_100/0.6)]",
        )}
      >
        <span
          className={cn(
            "absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-[0_2px_4px_rgb(92_33_52/0.2)] transition-transform duration-200",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
