import type { ReactNode } from "react";
import { cn } from "./cn";

type EmptyStateProps = {
  title: string;
  text?: string;
  /** A button or link, e.g. "Lisää ensimmäinen resepti". */
  action?: ReactNode;
  className?: string;
};

/** Friendly message with a small sleepy jellyfish, for empty lists and no results. */
export function EmptyState({
  title,
  text,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-card px-6 py-8 text-center frosted",
        className,
      )}
    >
      <svg
        width="64"
        height="80"
        viewBox="0 0 100 125"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <radialGradient id="empty-jelly" cx="50%" cy="30%" r="70%">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.45" stopColor="#ffe8f4" />
            <stop offset="1" stopColor="#ffaad3" />
          </radialGradient>
        </defs>
        <g fill="none" stroke="#ffaad3" strokeWidth="4" strokeLinecap="round">
          <path d="M28 58c-4 14 6 22 0 36" />
          <path d="M44 60c-3 15 6 24 1 40" />
          <path d="M57 60c3 15-6 24-1 40" />
          <path d="M72 58c4 14-6 22 0 36" />
        </g>
        <path
          d="M8 58C8 24 28 6 50 6s42 18 42 52c-8-5-14 4-21 0-7 5-14 5-21 0-7 5-14 5-21 0-7 4-13-5-21 0Z"
          fill="url(#empty-jelly)"
        />
        <path
          d="M36 39q4 3 8 0M56 39q4 3 8 0M46 47q4 2 8 0"
          stroke="#5c2134"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="33" cy="46" r="4" fill="#ff7fbd" opacity="0.5" />
        <circle cx="67" cy="46" r="4" fill="#ff7fbd" opacity="0.5" />
      </svg>
      <h2 className="text-[22px]">{title}</h2>
      {text && <p className="max-w-[32ch] text-[15px] text-soft">{text}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
