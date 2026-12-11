"use client";

import { useState } from "react";
import { cn } from "@/components/ui";

/**
 * Numbered steps in large text. Tapping a step marks it done (struck through) to keep
 * track while cooking; this is only kept on the page, never saved.
 */
export function Steps({ steps }: { steps: string[] }) {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  if (steps.length === 0) return null;

  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <section aria-labelledby="ohje" className="mt-8">
      <h2 id="ohje" className="text-[24px]">
        Ohje
      </h2>
      <p className="mt-1 mb-3 text-sm font-semibold text-soft">
        Napauta vaihetta, kun se on tehty.
      </p>
      <ol className="grid gap-2">
        {steps.map((step, i) => {
          const isDone = done.has(i);
          return (
            <li key={i}>
              <button
                type="button"
                aria-pressed={isDone}
                onClick={() => toggle(i)}
                className={cn(
                  "grid w-full grid-cols-[32px_minmax(0,1fr)] gap-3 rounded-field px-2 py-2.5 text-left text-[17px] leading-relaxed transition-colors duration-150",
                  isDone ? "text-soft" : "hover:bg-main-soft/50",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 grid size-8 place-items-center rounded-full text-[15px] font-extrabold transition-colors duration-150",
                    isDone
                      ? "bg-sea2-soft text-sea2-ink"
                      : "bg-main text-on-main",
                  )}
                >
                  {isDone ? "✓" : i + 1}
                </span>
                <span className={cn(isDone && "line-through decoration-2")}>
                  <span className="sr-only">Vaihe {i + 1}: </span>
                  {step}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
