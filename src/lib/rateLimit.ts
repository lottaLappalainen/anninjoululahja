/**
 * A small fixed-window rate limiter kept in memory. It is a backstop behind the
 * Vercel Firewall rule (see claude/OPERATIONS.md): each server instance counts on its own,
 * so it slows a flood down rather than stopping it exactly.
 */
export interface RateLimiter {
  /** Counts one request for `key`; false when the key is over the limit in this window. */
  take(key: string, now?: number): boolean;
}

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 5000,
}: {
  limit: number;
  windowMs: number;
  /** Forget everyone when this many keys are tracked, so memory stays bounded. */
  maxKeys?: number;
}): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();

  return {
    take(key, now = Date.now()) {
      const current = windows.get(key);
      if (!current || now - current.start >= windowMs) {
        if (!current && windows.size >= maxKeys)
          pruneExpired(windows, now, windowMs, maxKeys);
        windows.set(key, { start: now, count: 1 });
        return true;
      }
      current.count += 1;
      return current.count <= limit;
    },
  };
}

function pruneExpired(
  windows: Map<string, { start: number }>,
  now: number,
  windowMs: number,
  maxKeys: number,
) {
  for (const [key, w] of windows) {
    if (now - w.start >= windowMs) windows.delete(key);
  }
  if (windows.size >= maxKeys) windows.clear();
}

/** Writes (saves and upload tokens): 60 per minute per IP, as in the plan. */
export const WRITE_LIMIT = { limit: 60, windowMs: 60_000 } as const;

let writeLimiter: RateLimiter | undefined;

/** The shared limiter for all writes in this server instance. */
export function writeRateLimiter(): RateLimiter {
  return (writeLimiter ??= createRateLimiter(WRITE_LIMIT));
}

/** The caller's IP as Vercel reports it; "unknown" when missing (local development). */
export function clientIp(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
