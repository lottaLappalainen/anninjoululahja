"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { useRef } from "react";
import type { Tone } from "./Chip";
import { cn } from "./cn";
import { Icon, type IconName } from "./Icon";

export type DropdownOption<T extends string> = { value: T; label: string };

type DropdownProps<T extends string> = {
  /** Name of the choice, e.g. "Treeni". Shown on the trigger while nothing is chosen. */
  label: string;
  options: readonly DropdownOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** Adds a first option that clears the choice (value null), e.g. "Kaikki". */
  clearLabel?: string;
  icon?: IconName;
  /**
   * chip: looks like a filter chip and turns pink while something is chosen.
   * plain: a quiet text button, e.g. for the sort order.
   */
  variant?: "chip" | "plain";
  /** Colour of the chip while something is chosen. */
  tone?: Tone;
  align?: "start" | "end";
  className?: string;
};

/** Value Radix uses for the "clear" option: Radix radio values are strings. */
const NONE = "__none__";

/**
 * A button that opens a small menu with one choice (a radio group). Used instead of the
 * browser's own <select>, which looks out of place in a desktop browser.
 */
export function Dropdown<T extends string>({
  label,
  options,
  value,
  onChange,
  clearLabel,
  icon,
  variant = "chip",
  tone = "pink",
  align = "start",
  className,
}: DropdownProps<T>) {
  const chosen = options.find((o) => o.value === value) ?? null;
  const active = variant === "chip" && chosen !== null;
  const items: { value: string; label: string }[] = [
    ...(clearLabel ? [{ value: NONE, label: clearLabel }] : []),
    ...options,
  ];
  // Whether the menu was last used with a finger or mouse. Then focus is not moved back
  // to the button on close, which would draw the keyboard focus ring on it.
  const usedPointer = useRef(false);

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={`${label}: ${chosen?.label ?? clearLabel ?? "ei valittu"}`}
        className={cn(
          "inline-flex min-h-11 flex-none items-center gap-1.5 rounded-full text-sm font-bold whitespace-nowrap transition-colors duration-150 select-none",
          variant === "chip" && "px-3.5",
          variant === "plain" && "-mr-2 px-2 text-soft hover:text-ink",
          variant === "chip" &&
            (active
              ? cn(
                  "border border-transparent",
                  tone === "blue"
                    ? "bg-sea2 text-sea2-ink"
                    : "bg-main text-on-main",
                )
              : "text-ink frosted hover:bg-white/90"),
          className,
        )}
      >
        {icon && <Icon name={icon} size={16} />}
        {chosen?.label ?? label}
        <Icon name="chevronDown" size={14} className="opacity-70" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          onPointerDown={() => (usedPointer.current = true)}
          onKeyDown={() => (usedPointer.current = false)}
          onCloseAutoFocus={(event) => {
            if (usedPointer.current) event.preventDefault();
            usedPointer.current = false;
          }}
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] min-w-[200px] origin-[var(--radix-dropdown-menu-content-transform-origin)] overflow-y-auto rounded-[18px] border border-line bg-card-solid p-1.5 text-ink shadow-[0_10px_30px_rgb(92_33_52/0.16)] outline-none motion-safe:animate-[pop-in_140ms_ease-out]"
        >
          <Menu.Label className="px-3 pt-1.5 pb-1 text-xs font-bold tracking-wide text-soft uppercase">
            {label}
          </Menu.Label>
          <Menu.RadioGroup
            value={value ?? NONE}
            onValueChange={(next) =>
              onChange(next === NONE ? null : (next as T))
            }
          >
            {items.map((item) => (
              <Menu.RadioItem
                key={item.value}
                value={item.value}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-[15px] font-bold outline-none select-none data-[highlighted]:bg-main-soft data-[state=checked]:text-acc"
              >
                {item.label}
                <Menu.ItemIndicator>
                  <Icon name="check" size={18} />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
