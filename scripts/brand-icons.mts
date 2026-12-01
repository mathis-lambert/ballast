/**
 * Derives every icon file from the mark in src/core/brand.ts. Run after changing the mark:
 *   npm run brand:icons
 * Writes the favicon (adaptive SVG + ICO), the Apple touch icon and the README logos.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { markSvg } from "../src/core/brand";
import { launchChromium } from "../src/server/pdf";

process.env.DATABASE_URL ??= "postgres://unused/unused";

const browser = await launchChromium();

/** Renders an SVG to a transparent PNG of the given size, on a page of exactly that size. */
async function png(svg: string, size: number): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  const data = await page.screenshot({ omitBackground: true, type: "png" });
  await page.close();
  return data;
}

/** An ICO file holding PNG images (supported by every browser that still asks for one). */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size % 256, entry);
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

const tile = markSvg({ tile: true });
const favicon = ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tile, size) }))));
// iOS masks the corners itself: the touch icon is a full square.
const touch = await png(markSvg({ tile: true, radius: 0 }), 180);

await mkdir("docs/brand", { recursive: true });
await Promise.all([
  writeFile("src/app/icon.svg", markSvg({ tile: true, adaptive: true }) + "\n"),
  writeFile("src/app/favicon.ico", favicon),
  writeFile("src/app/apple-icon.png", touch),
  writeFile("docs/brand/mark-light.svg", markSvg({ size: 64 }) + "\n"),
  writeFile("docs/brand/mark-dark.svg", markSvg({ size: 64, scheme: "dark" }) + "\n"),
  writeFile("docs/brand/icon.svg", tile + "\n"),
]);
await browser.close();
console.log("Brand icons written: src/app/{icon.svg,favicon.ico,apple-icon.png}, docs/brand/*.svg");
