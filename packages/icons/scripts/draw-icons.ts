import { Buffer } from "node:buffer";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { homeIcon, icoOf, tabIcon, withIcons } from "../src/icons.ts";

/** Draws the icons of every app again, after a change to its mark. */

const png = async (svg: string, side: number) =>
  sharp(Buffer.from(svg), { density: 600 })
    .resize(side, side)
    .png({ compressionLevel: 9 })
    .toBuffer();

for (const product of withIcons) {
  const folder = new URL(`../../../apps/${product}/public/`, import.meta.url);
  const write = async (name: string, content: string | Uint8Array) =>
    writeFile(fileURLToPath(new URL(name, folder)), content);

  await write("icon.svg", tabIcon(product));
  const home = homeIcon(product);
  await write("icon-192.png", await png(home, 192));
  await write("icon-512.png", await png(home, 512));
  await write("icon-maskable-512.png", await png(home, 512));
  await write("apple-touch-icon.png", await png(home, 180));
  const pictures = await Promise.all(
    [16, 32, 48].map(async (side) => ({
      side,
      png: await png(tabIcon(product), side),
    })),
  );
  await write("favicon.ico", icoOf(pictures));
}
