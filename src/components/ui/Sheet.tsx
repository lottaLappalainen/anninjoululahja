"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useSyncExternalStore, type ReactNode } from "react";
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

/** Same breakpoint as Tailwind's `sm`. */
const WIDE_QUERY = "(min-width: 640px)";

function subscribeWide(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const mql = window.matchMedia(WIDE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const isWide = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia(WIDE_QUERY).matches;

/** True on tablet and desktop widths; false on phones and during server rendering. */
function useWideScreen() {
  return useSyncExternalStore(subscribeWide, isWide, () => false);
}

/**
 * Secondary panel for filters, ingredient products and the like. On phones it is an
 * iOS-style bottom sheet (swipe down or tap outside to close); on wider screens a centred
 * dialog, so it doesn't open as a strip at the bottom of a desktop window.
 */
export function Sheet(props: SheetProps) {
  return useWideScreen() ? (
    <CenteredSheet {...props} />
  ) : (
    <BottomSheet {...props} />
  );
}

function BottomSheet({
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

function CenteredSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgb(92_33_52/0.28)] motion-safe:animate-[fade-in_150ms_ease-out]" />
        <Dialog.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[min(92vw,560px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-card bg-card-solid text-ink shadow-[0_12px_40px_rgb(92_33_52/0.18)] outline-none motion-safe:animate-[pop-in_180ms_ease-out]",
            className,
          )}
        >
          <div className="px-5 pt-5 pb-3">
            <Dialog.Title className="font-display text-2xl font-semibold">
              {title}
            </Dialog.Title>
            {description ? (
              <Dialog.Description className="mt-1 text-[15px] text-soft">
                {description}
              </Dialog.Description>
            ) : (
              <Dialog.Description className="sr-only">
                {title}
              </Dialog.Description>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
            {children}
          </div>
          {footer && (
            <div className="flex gap-3 border-t border-line bg-card-solid px-5 pt-3 pb-5">
              {footer}
            </div>
          )}
          {!footer && <div className="pb-1" />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
