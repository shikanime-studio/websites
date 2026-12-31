import { marks, markSize } from "@shikanime-studio/design/marks";
import { palette } from "@shikanime-studio/design/palette";

export type Product = keyof typeof marks;

/** All that people open. The studio's site has the logo of the studio. */
export const withIcons = [
  "accounts",
  "boites",
  "docs",
  "fade",
  "hakurei",
  "links",
  "reiya",
  "sorties",
  "support",
  "transfert",
] as const satisfies readonly Product[];

/**
 * How much of an icon the mark fills. Android may cut an icon to a circle of
 * 80% of its width, and the corners of the mark have to stay inside.
 */
export const markShare = 0.56;

const mark = (product: Product) =>
  `<path fill="${palette.signal[0]}" fill-rule="evenodd" d="${marks[product]}"/>`;

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(markSize)} ${String(markSize)}">${body}</svg>\n`;

/** A file with one thing in it, laid out as `nix fmt` does. */
const svgFile = (body: string) =>
  `<?xml version="1.0"?>\n${svg(`\n  ${body}\n`)}`;

/** For the tab of a browser: the mark alone, on whatever colour the tab has. */
export const tabIcon = (product: Product): string => svgFile(mark(product));

/** For a home screen, which wants a ground: the mark on the dark canvas. */
export function homeIcon(product: Product): string {
  const side = String(markSize);
  const margin = String((markSize * (1 - markShare)) / 2);
  return svg(
    `<path fill="${palette.canvas[1]}" d="M0 0h${side}v${side}H0z"/><g transform="translate(${margin} ${margin}) scale(${String(markShare)})">${mark(product)}</g>`,
  );
}

const HEADER = 6;
const ENTRY = 16;

/** A `favicon.ico` out of square PNGs, for a browser that reads no SVG there. */
export function icoOf(
  pictures: readonly { side: number; png: Uint8Array }[],
): Uint8Array {
  const start = HEADER + ENTRY * pictures.length;
  const length = pictures.reduce((sum, { png }) => sum + png.length, start);
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, pictures.length, true);
  let offset = start;
  for (const [index, { side, png }] of pictures.entries()) {
    const entry = HEADER + ENTRY * index;
    // One byte for the side, in which 0 stands for 256.
    view.setUint8(entry, side % 256);
    view.setUint8(entry + 1, side % 256);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, png.length, true);
    view.setUint32(entry + 12, offset, true);
    bytes.set(png, offset);
    offset += png.length;
  }
  return bytes;
}
