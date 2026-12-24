import { readPreview } from "../codec/preview";
import { fitSize } from "./plan";

/**
 * A small WebP of a photo as the camera made it. The browser scales images
 * well by itself, so this needs no GPU.
 */
export async function createThumbnail(
  file: File,
  mimeType: string | undefined,
  longEdge: number,
): Promise<Blob | null> {
  const preview = await readPreview({
    mimeType,
    getFile: () => Promise.resolve(file),
  });
  if (!preview || !preview.type.startsWith("image/")) return null;
  const blob =
    "blob" in preview
      ? preview.blob
      : new Blob([preview.bytes], { type: preview.type });
  const photo = await createImageBitmap(blob);
  const { width, height } = fitSize(photo.width, photo.height, longEdge);
  // Not `createImageBitmap(photo, { resizeWidth })`: Chrome then forgets that
  // the photo was already turned upright.
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, 0, 0, width, height);
  photo.close();
  return canvas.convertToBlob({ type: "image/webp" });
}
