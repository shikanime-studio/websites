import type { Page } from "@playwright/test";
import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";

/** The same photo again, drawn by the browser through a filter. */
export async function filtered(
  page: Page,
  { bytes }: FolderFile,
  name: string,
  filter: string,
  isMirrored = false,
): Promise<FolderFile> {
  const base64 = await page.evaluate(
    async ({ base64, filter, isMirrored }) => {
      const answer = await fetch(`data:image/jpeg;base64,${base64}`);
      const bitmap = await createImageBitmap(await answer.blob());
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [bitmap.width, bitmap.height];
      const context = canvas.getContext("2d")!;
      context.filter = filter;
      if (isMirrored) context.setTransform(-1, 0, 0, 1, canvas.width, 0);
      context.drawImage(bitmap, 0, 0);
      return canvas.toDataURL("image/jpeg", 0.95).split(",")[1]!;
    },
    { base64: Buffer.from(bytes).toString("base64"), filter, isMirrored },
  );
  return { name, bytes: Buffer.from(base64, "base64") };
}
