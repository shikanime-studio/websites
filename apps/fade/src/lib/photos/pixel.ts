import type { Point } from "./zoom";

let reader: OffscreenCanvasRenderingContext2D | undefined;

/** Reads one pixel after another, without a copy of the whole photo. */
export function colorAt(bitmap: ImageBitmap, { x, y }: Point) {
  reader ??= new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  })!;
  const at = (share: number, size: number) =>
    Math.min(size - 1, Math.floor(share * size));
  const [left, top] = [at(x, bitmap.width), at(y, bitmap.height)];
  reader.drawImage(bitmap, left, top, 1, 1, 0, 0, 1, 1);
  const [r, g, b] = reader.getImageData(0, 0, 1, 1).data;
  return [r! / 255, g! / 255, b! / 255] as const;
}
