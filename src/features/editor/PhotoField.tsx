"use client";

import { upload } from "@vercel/blob/client";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Button, FieldLabel, Icon, useToast } from "@/components/ui";
import { photoPathname } from "@/lib/photo";
import { PhotoError, processPhoto, type ProcessedPhoto } from "./processPhoto";

/**
 * The Blob client retries a failed upload for many minutes; a ~300 KB photo takes seconds
 * even on slow mobile data, so give up after this and offer "Yritä uudelleen".
 */
export const UPLOAD_TIMEOUT_MS = 60_000;

type Status =
  | { kind: "idle" }
  | { kind: "processing" }
  | { kind: "uploading"; percent: number };

/**
 * "Kuva": add, change or remove the recipe photo. A picked photo is shrunk on the phone,
 * shown at once, and uploaded straight to Blob storage; the recipe only points to it
 * after "Tallenna". `onBusyChange` lets the form wait for the upload before saving.
 */
export function PhotoField({
  value,
  onChange,
  nameSeed,
  onBusyChange,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  /** Recipe id or title, used in the file name. */
  nameSeed: string;
  onBusyChange: (busy: boolean) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [preview, setPreview] = useState<string | null>(null);
  const { show, dismiss } = useToast();
  // The upload error toast's "Yritä uudelleen" uploads into this form; once the form has
  // left the screen it would only leave an unused photo in storage, so it closes then.
  // Every such toast is remembered, since two failed uploads can show two at once.
  const errorToasts = useRef(new Set<number>());
  useEffect(() => {
    const ids = errorToasts.current;
    return () => {
      ids.forEach(dismiss);
      ids.clear();
    };
  }, [dismiss]);
  const busy = status.kind !== "idle";

  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  // Free the preview's memory when it is replaced or the form closes.
  useEffect(
    () => () => void (preview && URL.revokeObjectURL(preview)),
    [preview],
  );
  useEffect(() => () => abort.current?.abort(), []);

  const send = async (photo: ProcessedPhoto) => {
    const controller = new AbortController();
    abort.current = controller;
    setStatus({ kind: "uploading", percent: 0 });
    let timedOut = false;
    // The Blob client throttles progress events and sends its last "100 %" ~100 ms after
    // the upload has finished; without this flag that late event marks the photo busy again.
    let finished = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, UPLOAD_TIMEOUT_MS);
    try {
      const result = await upload(
        photoPathname(nameSeed, photo.contentType),
        photo.blob,
        {
          access: "public",
          handleUploadUrl: "/api/upload",
          contentType: photo.contentType,
          abortSignal: controller.signal,
          onUploadProgress: ({ percentage }) => {
            if (!finished)
              setStatus({ kind: "uploading", percent: Math.round(percentage) });
          },
        },
      );
      finished = true;
      onChange(result.url);
      setStatus({ kind: "idle" });
    } catch {
      finished = true;
      setStatus({ kind: "idle" });
      // Aborted by the user (new photo picked, photo removed, form closed): no message.
      if (controller.signal.aborted && !timedOut) return;
      setPreview(null);
      errorToasts.current.add(
        show({
          tone: "error",
          message: navigator.onLine
            ? "Kuvan lataus ei onnistunut."
            : "Kuvan lataus ei onnistunut. Tarkista nettiyhteys.",
          onRetry: () => {
            setPreview(URL.createObjectURL(photo.blob));
            void send(photo);
          },
        }),
      );
    } finally {
      clearTimeout(timer);
      if (abort.current === controller) abort.current = null;
    }
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    abort.current?.abort();
    setStatus({ kind: "processing" });
    setPreview(URL.createObjectURL(file));
    let photo: ProcessedPhoto;
    try {
      photo = await processPhoto(file);
    } catch (e) {
      setStatus({ kind: "idle" });
      setPreview(null);
      show({
        tone: "error",
        message:
          e instanceof PhotoError
            ? e.message
            : "Kuvan käsittely ei onnistunut.",
      });
      return;
    }
    // Show the shrunk version: it is what will be saved.
    setPreview(URL.createObjectURL(photo.blob));
    await send(photo);
  };

  const remove = () => {
    abort.current?.abort();
    setPreview(null);
    setStatus({ kind: "idle" });
    onChange(null);
  };

  const shown = preview ?? value;

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id} optional>
        Kuva
      </FieldLabel>
      <input
        ref={input}
        id={id}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          // Allow picking the same file again later.
          e.target.value = "";
        }}
      />

      {shown ? (
        <>
          <div className="relative aspect-[4/3] overflow-hidden rounded-field bg-main-soft">
            <Image
              src={shown}
              alt="Reseptin kuva"
              fill
              sizes="(max-width: 520px) 100vw, 480px"
              // Local previews (blob: URLs) can't go through the image optimizer.
              unoptimized={shown.startsWith("blob:")}
              className="object-cover"
            />
            {busy && <Progress status={status} />}
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon="camera"
              fullWidth
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              Vaihda kuva
            </Button>
            <Button variant="danger" icon="trash" fullWidth onClick={remove}>
              Poista kuva
            </Button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-field border-2 border-dashed border-line-strong bg-white/60 text-acc transition-colors hover:bg-white/85"
        >
          <Icon name="camera" size={30} />
          <span className="font-extrabold">Lisää kuva</span>
          <span className="text-sm font-semibold text-soft">
            Ota kuva tai valitse kirjastosta
          </span>
        </button>
      )}
    </div>
  );
}

function Progress({ status }: { status: Status }) {
  const percent = status.kind === "uploading" ? status.percent : null;
  return (
    <div className="absolute inset-x-0 bottom-0 bg-[rgb(92_33_52/0.55)] px-3 py-2 text-white">
      <p role="status" className="text-sm font-bold">
        {percent === null
          ? "Käsitellään kuvaa…"
          : `Ladataan kuvaa… ${percent} %`}
      </p>
      <div
        role="progressbar"
        aria-label="Kuvan lataus"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/30"
      >
        <div
          className="h-full rounded-full bg-white transition-[width] duration-200"
          style={{ width: `${percent ?? 8}%` }}
        />
      </div>
    </div>
  );
}
