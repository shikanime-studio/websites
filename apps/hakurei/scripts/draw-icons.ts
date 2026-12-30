import { Buffer } from "node:buffer";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/** Draws the icons again: the gate of the shrine, white on its red. */

const gate =
  "M10 15Q32 21 54 15L52.5 22Q32 27 11.5 22ZM14 28.5H50V33H14ZM19 24.5H24.5L23.5 51H18ZM39.5 24.5H45L46 51H40.5ZM29.5 24H34.5V32H29.5Z";
const icon = (scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#d42a1c" d="M0 0h64v64H0z"/><path fill="#fff" transform="translate(${32 * (1 - scale)} ${33 * (1 - scale)}) scale(${scale})" d="${gate}"/></svg>\n`;

const write = async (name: string, content: string | Uint8Array) =>
  writeFile(
    fileURLToPath(new URL(`../public/${name}`, import.meta.url)),
    content,
  );
const png = async (side: number, scale: number) =>
  sharp(Buffer.from(icon(scale)), { density: 600 })
    .resize(side, side)
    .png({ compressionLevel: 9 })
    .toBuffer();

await write("icon.svg", icon(1.1));
await write("icon-192.png", await png(192, 1));
await write("icon-512.png", await png(512, 1));
// Android may cut it to a circle of 80% of its width.
await write("icon-maskable-512.png", await png(512, 0.85));
await write("apple-touch-icon.png", await png(180, 1));
