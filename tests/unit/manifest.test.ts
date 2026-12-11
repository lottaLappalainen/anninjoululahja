import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const root = path.resolve(import.meta.dirname, "..", "..");

/** Width and height from a PNG file's IHDR chunk. */
function pngSize(file: string) {
  const data = readFileSync(file);
  expect(data.subarray(1, 4).toString()).toBe("PNG");
  return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`;
}

describe("web app manifest", () => {
  const m = manifest();

  it("opens full screen at the recipe list in the app's pink", () => {
    expect(m).toMatchObject({
      name: "Reseptit",
      short_name: "Reseptit",
      display: "standalone",
      start_url: "/",
      lang: "fi",
      background_color: "#ffd3e8",
      theme_color: "#ffd3e8",
    });
  });

  it("lists icons that exist with the sizes it claims", () => {
    expect(m.icons?.map((i) => i.purpose)).toEqual(["any", "any", "maskable"]);
    for (const icon of m.icons ?? []) {
      const file = path.join(root, "public", icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      expect(pngSize(file)).toBe(icon.sizes);
    }
  });

  it("has the iPhone home-screen icon at 180 px", () => {
    expect(pngSize(path.join(root, "src", "app", "apple-icon.png"))).toBe(
      "180x180",
    );
  });
});
