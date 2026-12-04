"use client";

import type { ReactNode } from "react";
import { Drawer } from "vaul";
import { cn } from "./cn";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Sticky area at the bottom, e.g. "Tyhjennä" and "Näytä 12 reseptiä". */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * iOS-style bottom sheet: swipe down or tap outside to close. Used for filters,
 * ingredient products and other secondary panels.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-[rgb(92_33_52/0.28)]" />
        <Drawer.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-[560px] flex-col rounded-t-sheet bg-card-solid text-ink shadow-[0_-8px_30px_rgb(92_33_52/0.12)] outline-none",
            className,
          )}
        >
          <Drawer.Handle className="mt-2.5 mb-1 !h-1.5 !w-11 !bg-main" />
          <div className="pt-2 px-safe pb-3">
            <Drawer.Title className="font-display text-2xl font-semibold">
              {title}
            </Drawer.Title>
            {description ? (
              <Drawer.Description className="mt-1 text-[15px] text-soft">
                {description}
              </Drawer.Description>
            ) : (
              <Drawer.Description className="sr-only">
                {title}
              </Drawer.Description>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-safe pb-4">
            {children}
          </div>
          {footer && (
            <div className="flex gap-3 border-t border-line bg-card-solid pt-3 px-safe pb-safe">
              {footer}
            </div>
          )}
          {!footer && <div className="pb-safe" />}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
