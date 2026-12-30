import type { Blemish } from "@shikanime-studio/people";

/** The colors of a bitmap. */
export function pictureOf(bitmap: ImageBitmap): Blemish.Picture {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, width, height);
}
