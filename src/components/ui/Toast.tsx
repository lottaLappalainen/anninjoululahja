"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "./cn";
import { Icon } from "./Icon";

export type ToastTone = "success" | "info" | "error";

export type ToastOptions = {
  message: string;
  tone?: ToastTone;
  /** For errors: shows a "Yritä uudelleen" button that calls this. */
  onRetry?: () => void;
  /** Overrides the default display time in milliseconds. */
  durationMs?: number;
};

type ToastItem = ToastOptions & { id: number; tone: ToastTone };

/** Errors stay longer so there is time to tap "Yritä uudelleen". */
export const TOAST_DURATION_MS: Record<ToastTone, number> = {
  success: 3500,
  info: 3500,
  error: 8000,
};

type ToastApi = {
  show: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>.");
  return api;
}

/** Holds the toasts and renders them at the bottom of the screen. Put once in the root layout. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((all) => all.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      const tone = options.tone ?? "success";
      // Keep at most three on screen; the newest wins.
      setToasts((all) => [...all.slice(-2), { ...options, id, tone }]);
      timers.current.set(
        id,
        setTimeout(
          () => dismiss(id),
          options.durationMs ?? TOAST_DURATION_MS[tone],
        ),
      );
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Raised above a fixed bottom bar when a page sets --toast-offset (useToastOffset). */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[var(--toast-offset,0px)] z-[60] flex flex-col items-center gap-2 px-safe pb-safe"
      >
        {toasts.map((toast) => (
          <ToastView
            key={toast.id}
            toast={toast}
            onDismiss={() => dismiss(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: () => void;
}) {
  const isError = toast.tone === "error";
  return (
    <div
      // Errors are announced right away by screen readers; others wait politely.
      role={isError ? "alert" : undefined}
      className={cn(
        "pointer-events-auto flex w-full max-w-[440px] items-center gap-3 rounded-[18px] border px-4 py-2.5 shadow-[0_8px_24px_rgb(92_33_52/0.14)] motion-safe:animate-[toast-in_200ms_ease-out]",
        isError
          ? "border-danger/25 bg-danger-soft text-danger"
          : "border-line bg-card-solid text-ink",
      )}
    >
      <Icon
        name={isError ? "close" : toast.tone === "success" ? "check" : "star"}
        size={18}
        className={cn("flex-none", !isError && "text-acc")}
      />
      <p className="min-w-0 flex-1 text-[15px] font-bold">{toast.message}</p>
      {toast.onRetry && (
        <button
          type="button"
          onClick={() => {
            onDismiss();
            toast.onRetry?.();
          }}
          className="min-h-11 flex-none rounded-full px-3 text-[15px] font-extrabold underline-offset-2 hover:underline"
        >
          Yritä uudelleen
        </button>
      )}
      <button
        type="button"
        aria-label="Sulje ilmoitus"
        onClick={onDismiss}
        className="-mr-2 grid size-11 flex-none place-items-center rounded-full opacity-70 hover:opacity-100"
      >
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}
