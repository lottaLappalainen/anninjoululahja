"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** "danger" for destructive actions such as deleting a recipe. */
  tone?: "primary" | "danger";
  onConfirm: () => void;
};

/** A small centred question with two answers, e.g. "Poistetaanko resepti?". */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Peruuta",
  tone = "primary",
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgb(92_33_52/0.28)] motion-safe:animate-[fade-in_150ms_ease-out]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-card bg-card-solid p-5 text-ink shadow-[0_12px_40px_rgb(92_33_52/0.18)] outline-none motion-safe:animate-[pop-in_180ms_ease-out]">
          <Dialog.Title className="font-display text-[22px] font-semibold">
            {title}
          </Dialog.Title>
          {description ? (
            <Dialog.Description className="mt-2 text-[15px] text-soft">
              {description}
            </Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}
          <div className="mt-5 flex gap-3">
            <Dialog.Close asChild>
              <Button variant="secondary" fullWidth>
                {cancelLabel}
              </Button>
            </Dialog.Close>
            <Button
              variant={tone}
              fullWidth
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
