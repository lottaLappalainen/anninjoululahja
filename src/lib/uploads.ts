/**
 * Rules for photo uploads. The browser uploads straight to Vercel Blob with a short-lived
 * token from /api/upload; these rules are written into that token, so Blob itself
 * refuses anything else.
 */

/** The phone resizes photos to WebP (phase 10); JPEG is the fallback. */
export const IMAGE_CONTENT_TYPES = ["image/webp", "image/jpeg"] as const;

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** How long an upload token is valid. */
export const UPLOAD_TOKEN_TTL_MS = 10 * 60 * 1000;

/** The token request is a small JSON message; anything bigger is refused before parsing. */
export const MAX_UPLOAD_REQUEST_BYTES = 8 * 1024;

/**
 * Allowed paths: "images/<name>.webp|jpg|jpeg" with a lowercase name of letters,
 * digits and dashes. Blob adds a random suffix, so names never collide or overwrite.
 */
const IMAGE_PATH = /^images\/[a-z0-9]+(-[a-z0-9]+)*\.(webp|jpe?g)$/;

export function isAllowedImagePath(pathname: string): boolean {
  return pathname.length <= 160 && IMAGE_PATH.test(pathname);
}
