// @vitest-environment node
import { getPayloadFromClientToken } from "@vercel/blob/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A made-up token in the right format: creating upload tokens is local signing, no network.
const FAKE_TOKEN = "vercel_blob_rw_teststore_secretsecretsecret";

const tokenRequest = (pathname: string, ip = "1.1.1.1") =>
  new Request("http://localhost/api/upload", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify({
      type: "blob.generate-client-token",
      payload: { pathname, clientPayload: null, multipart: false },
    }),
  });

// Each test loads the route fresh, so the shared rate limiter starts from zero.
const loadRoute = async () => (await import("@/app/api/upload/route")).POST;

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", FAKE_TOKEN);
  vi.stubEnv("STORAGE", "blob");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/api/upload", () => {
  it("gives a token that only allows one small WebP/JPEG photo under images/", async () => {
    const POST = await loadRoute();
    const res = await POST(tokenRequest("images/puuro-aaaa.webp"));
    expect(res.status).toBe(200);
    const { type, clientToken } = (await res.json()) as {
      type: string;
      clientToken: string;
    };
    expect(type).toBe("blob.generate-client-token");
    const payload = getPayloadFromClientToken(clientToken);
    expect(payload).toMatchObject({
      pathname: "images/puuro-aaaa.webp",
      allowedContentTypes: ["image/webp", "image/jpeg"],
      maximumSizeInBytes: 2 * 1024 * 1024,
      addRandomSuffix: true,
      allowOverwrite: false,
    });
    expect(payload.validUntil).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000);
    expect(clientToken).not.toContain("secretsecretsecret");
  });

  it("refuses paths outside images/ and non-photo names", async () => {
    const POST = await loadRoute();
    for (const path of [
      "recipes/v-2026.json",
      "images/x.svg",
      "images/../recipes/x.webp",
    ]) {
      const res = await POST(tokenRequest(path));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "Kuvan nimi ei kelpaa." });
    }
  });

  it("refuses broken and oversized requests", async () => {
    const POST = await loadRoute();
    const broken = new Request("http://localhost/api/upload", {
      method: "POST",
      body: "{nope",
    });
    expect((await POST(broken)).status).toBe(400);
    const huge = new Request("http://localhost/api/upload", {
      method: "POST",
      body: "x".repeat(20_000),
    });
    expect((await POST(huge)).status).toBe(413);
  });

  it("is rate limited per IP", async () => {
    const POST = await loadRoute();
    const codes: number[] = [];
    for (let i = 0; i < 61; i++)
      codes.push((await POST(tokenRequest("images/a.webp", "9.9.9.9"))).status);
    expect(codes.slice(0, 60).every((c) => c === 200)).toBe(true);
    expect(codes[60]).toBe(429);
    expect((await POST(tokenRequest("images/a.webp", "8.8.8.8"))).status).toBe(
      200,
    );
  });

  it("is off without a Blob token", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    const POST = await loadRoute();
    expect((await POST(tokenRequest("images/a.webp"))).status).toBe(503);
  });

  it("is off locally when there is a token but the real store wasn't asked for", async () => {
    vi.stubEnv("STORAGE", "");
    const POST = await loadRoute();
    expect((await POST(tokenRequest("images/a.webp"))).status).toBe(503);
  });

  it("is off in e2e runs even when the real store is asked for", async () => {
    vi.stubEnv("E2E_TESTS", "1");
    const POST = await loadRoute();
    expect((await POST(tokenRequest("images/a.webp"))).status).toBe(503);
  });
});
