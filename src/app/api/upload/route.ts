import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { clientIp, writeRateLimiter } from "@/lib/rateLimit";
import { blobToken } from "@/lib/storage";
import {
  IMAGE_CONTENT_TYPES,
  isAllowedImagePath,
  MAX_IMAGE_BYTES,
  MAX_UPLOAD_REQUEST_BYTES,
  UPLOAD_TOKEN_TTL_MS,
} from "@/lib/uploads";

const BAD_PATH = "Kuvan nimi ei kelpaa.";

/**
 * Issues short-lived Vercel Blob client-upload tokens for recipe photos.
 * The Blob token never leaves the server; each upload token only allows one WebP/JPEG
 * photo of at most 2 MB under images/, with a random suffix and no overwriting.
 */
export async function POST(request: Request): Promise<Response> {
  if (!writeRateLimiter().take(clientIp(request.headers))) {
    return error(429, "Liian monta pyyntöä. Odota hetki ja yritä uudelleen.");
  }
  // Same rule as the recipes: locally a token alone doesn't open the real store.
  const token = blobToken();
  if (!token) {
    return error(
      503,
      "Kuvien lataus ei ole käytössä ilman Vercel Blob -yhteyttä.",
    );
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_REQUEST_BYTES)
    return error(413, "Pyyntö on liian suuri.");
  const text = await request.text();
  if (text.length > MAX_UPLOAD_REQUEST_BYTES)
    return error(413, "Pyyntö on liian suuri.");

  let body: HandleUploadBody;
  try {
    body = JSON.parse(text) as HandleUploadBody;
  } catch {
    return error(400, "Virheellinen pyyntö.");
  }

  try {
    const result = await handleUpload({
      body,
      request,
      token,
      onBeforeGenerateToken: async (pathname) => {
        if (!isAllowedImagePath(pathname)) throw new Error(BAD_PATH);
        return {
          allowedContentTypes: [...IMAGE_CONTENT_TYPES],
          maximumSizeInBytes: MAX_IMAGE_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
          validUntil: Date.now() + UPLOAD_TOKEN_TTL_MS,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    // Only our own message goes back; library errors may describe internals.
    return error(
      400,
      e instanceof Error && e.message === BAD_PATH
        ? BAD_PATH
        : "Lataus ei onnistunut.",
    );
  }
}

function error(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}
