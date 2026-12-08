import {
  fitWithin,
  PHOTO_MAX_INPUT_BYTES,
  PHOTO_QUALITIES,
  PHOTO_TARGET_BYTES,
} from "@/lib/photo";
import { MAX_IMAGE_BYTES } from "@/lib/uploads";

export type ProcessedPhoto = {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  width: number;
  height: number;
};

/** A message the photo field can show as is. */
export class PhotoError extends Error {}

/**
 * Turns a photo from the camera or library into a small upload: decoded the right way
 * up, longest side 1600 px, WebP (JPEG where the browser can't write WebP), under
 * ~400 KB when possible. Runs in the browser.
 */
export async function processPhoto(file: File): Promise<ProcessedPhoto> {
  if (file.size > PHOTO_MAX_INPUT_BYTES) {
    throw new PhotoError("Kuva on liian suuri. Valitse pienempi kuva.");
  }
  const source = await decode(file);
  try {
    const { width, height } = fitWithin(source.width, source.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("Kuvan käsittely ei onnistunut.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source.image, 0, 0, width, height);

    let last: ProcessedPhoto | null = null;
    for (const quality of PHOTO_QUALITIES) {
      last = await encode(canvas, quality, width, height);
      if (last.blob.size <= PHOTO_TARGET_BYTES) return last;
    }
    if (!last || last.blob.size > MAX_IMAGE_BYTES) {
      throw new PhotoError("Kuvaa ei saatu tarpeeksi pieneksi.");
    }
    return last;
  } finally {
    source.release();
  }
}

type Decoded = {
  image: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
};

/** createImageBitmap applies the photo's orientation; an <img> is the fallback. */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        image: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Fall through: some browsers decode more formats in <img>.
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoError(
      "Kuvaa ei voitu avata. Kokeile toista kuvaa (esim. JPEG).",
    );
  }
  return {
    image: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => URL.revokeObjectURL(url),
  };
}

async function encode(
  canvas: HTMLCanvasElement,
  quality: number,
  width: number,
  height: number,
): Promise<ProcessedPhoto> {
  const webp = await toBlob(canvas, "image/webp", quality);
  // Browsers that can't write WebP silently return PNG instead.
  if (webp?.type === "image/webp") {
    return { blob: webp, contentType: "image/webp", width, height };
  }
  const jpeg = await toBlob(canvas, "image/jpeg", quality);
  if (!jpeg) throw new PhotoError("Kuvan käsittely ei onnistunut.");
  return { blob: jpeg, contentType: "image/jpeg", width, height };
}

function toBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
