import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";
import { Icon, type IconName } from "./Icon";

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> & {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  icon?: IconName;
  children: ReactNode;
};

/** Pill-shaped toggle used for filters. */
export function Chip({
  pressed,
  onPressedChange,
  icon,
  className,
  children,
  ...rest
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors duration-150 select-none",
        pressed
          ? "border border-transparent bg-main text-on-main"
          : "text-ink frosted hover:bg-white/90",
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

/** Small read-only label, e.g. "Vegaaninen" on a recipe card. */
export function Tag({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-main-soft px-2.5 py-0.5 text-[13px] font-bold whitespace-nowrap text-acc",
        className,
      )}
    >
      {children}
    </span>
  );
}
