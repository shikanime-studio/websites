import type { Product } from "../src/icons.ts";
import { Buffer } from "node:buffer";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { homeIcon, icoOf, inTab, onHomeScreen, tabIcon } from "../src/icons.ts";

/** Draws the icons of every app again, after a change to its mark. */

const png = async (svg: string, side: number) =>
  sharp(Buffer.from(svg), { density: 600 })
    .resize(side, side)
    .png({ compressionLevel: 9 })
    .toBuffer();

const writerFor = (product: Product) => {
  const folder = new URL(`../../../apps/${product}/public/`, import.meta.url);
  return async (name: string, content: string | Uint8Array) =>
    writeFile(fileURLToPath(new URL(name, folder)), content);
};

for (const product of inTab) {
  const write = writerFor(product);
  const icon = tabIcon(product);
  await write("icon.svg", icon);
  const pictures = await Promise.all(
    [16, 32, 48].map(async (side) => ({ side, png: await png(icon, side) })),
  );
  await write("favicon.ico", icoOf(pictures));
}

for (const product of onHomeScreen) {
  const write = writerFor(product);
  const icon = homeIcon(product);
  await write("icon-192.png", await png(icon, 192));
  await write("icon-512.png", await png(icon, 512));
  await write("icon-maskable-512.png", await png(icon, 512));
  await write("apple-touch-icon.png", await png(icon, 180));
}
