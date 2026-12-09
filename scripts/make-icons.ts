/**
 * Draws the app icon (the ocean's pink jellyfish) and writes every size the app needs:
 *   src/app/icon.svg          favicon for modern browsers
 *   src/app/favicon.ico       32 + 48 px, for the rest
 *   src/app/apple-icon.png    180 px, iPhone home screen
 *   public/icons/icon-192.png, icon-512.png            manifest
 *   public/icons/icon-maskable-512.png                 manifest, Android shapes (more margin)
 * Run with `npm run make-icons` after changing the drawing; the results are committed.
 * Rendering uses Playwright's WebKit, which is already installed for the e2e tests.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { webkit } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "..");

/**
 * The jellyfish from `components/ocean/Jellyfish.tsx` (100 × 150 units) on a pink sea.
 * `scale` sets its size in the 512 × 512 icon; `rounded` gives the favicon soft corners
 * (home screens and manifests round the corners themselves).
 */
function iconSvg({
  scale,
  rounded = false,
}: {
  scale: number;
  rounded?: boolean;
}): string {
  // Bell and tentacles fill about 100 × 145 units; centre that, nudged up a little.
  const x = 256 - 50 * scale;
  const y = 256 - 76 * scale - 6;
  const corner = rounded ? 112 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe3f0"/>
      <stop offset="1" stop-color="#ff9fcb"/>
    </linearGradient>
    <radialGradient id="bell" cx="50%" cy="30%" r="70%">
      <stop offset="0" stop-color="#fff" stop-opacity="0.98"/>
      <stop offset="0.45" stop-color="#ffeaf5"/>
      <stop offset="1" stop-color="#ffb6da"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${corner}" fill="url(#sea)"/>
  <g fill="#fff" opacity="0.55">
    <circle cx="92" cy="380" r="16"/>
    <circle cx="124" cy="430" r="9"/>
    <circle cx="420" cy="140" r="12"/>
    <circle cx="438" cy="330" r="7"/>
  </g>
  <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale})">
    <g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity="0.9">
      <path d="M26 58c-6 18 8 30 0 48s6 26 2 38"/>
      <path d="M42 60c-4 20 8 32 2 52"/>
      <path d="M58 60c4 20-8 32-2 52"/>
      <path d="M74 58c6 18-8 30 0 48s-6 26-2 38"/>
    </g>
    <path d="M8 58C8 24 28 6 50 6s42 18 42 52c-8-5-14 4-21 0-7 5-14 5-21 0-7 5-14 5-21 0-7 4-13-5-21 0Z" fill="url(#bell)" stroke="#f58fc0" stroke-width="1.6" stroke-linejoin="round"/>
    <ellipse cx="34" cy="24" rx="9" ry="5" fill="#fff" opacity="0.8" transform="rotate(-25 34 24)"/>
    <circle cx="40" cy="40" r="3.2" fill="#5c2134"/>
    <circle cx="60" cy="40" r="3.2" fill="#5c2134"/>
    <path d="M45 46q5 4 10 0" stroke="#5c2134" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="33" cy="46" r="4" fill="#ff7fbd" opacity="0.55"/>
    <circle cx="67" cy="46" r="4" fill="#ff7fbd" opacity="0.55"/>
  </g>
</svg>
`;
}

/** An .ico file holding PNG images (supported by every browser since Windows Vista). */
function ico(pngs: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * pngs.length;
  for (const { size, data } of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size % 256, 0);
    e.writeUInt8(size % 256, 1);
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]);
}

async function main() {
  const regular = iconSvg({ scale: 2.75 });
  // Maskable icons may be cut to a circle of 80 % of the width: keep the jellyfish inside.
  const maskable = iconSvg({ scale: 2.05 });
  const favicon = iconSvg({ scale: 2.75, rounded: true });

  const browser = await webkit.launch();
  const page = await browser.newPage();
  const render = async (svg: string, size: number, transparent = false) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg.replace(
        'width="512" height="512"',
        `width="${size}" height="${size}"`,
      )}</body></html>`,
    );
    return page.screenshot({
      omitBackground: transparent,
      clip: { x: 0, y: 0, width: size, height: size },
    });
  };

  const icons = path.join(ROOT, "public", "icons");
  const app = path.join(ROOT, "src", "app");
  await mkdir(icons, { recursive: true });
  await writeFile(path.join(app, "icon.svg"), favicon);
  await writeFile(path.join(app, "apple-icon.png"), await render(regular, 180));
  await writeFile(path.join(icons, "icon-192.png"), await render(regular, 192));
  await writeFile(path.join(icons, "icon-512.png"), await render(regular, 512));
  await writeFile(
    path.join(icons, "icon-maskable-512.png"),
    await render(maskable, 512),
  );
  await writeFile(
    path.join(app, "favicon.ico"),
    ico([
      { size: 32, data: await render(favicon, 32, true) },
      { size: 48, data: await render(favicon, 48, true) },
    ]),
  );
  await browser.close();
  console.log("Kuvakkeet tehty: src/app ja public/icons.");
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
