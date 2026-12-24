import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fitSize } from "./plan";
import { createThumbnail } from "./thumbnail";

afterEach(() => void vi.unstubAllGlobals());

/** A browser that decodes every photo to `size`, and draws on `canvases`. */
function stubBrowser(size: { width: number; height: number }) {
  const canvases: Array<{ width: number; height: number; type?: string }> = [];
  const close = vi.fn();
  vi.stubGlobal("createImageBitmap", async () => ({ ...size, close }));
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(width: number, height: number) {
        canvases.push({ width, height });
      }

      getContext = () => ({ drawImage: () => {} });
      convertToBlob = async ({ type }: { type: string }) =>
        new Blob([], { type });
    },
  );
  return { canvases, close };
}

const photo = new File([], "photo.jpg", { type: "image/jpeg" });

describe("createThumbnail", () => {
  it("is a WebP of the size that fits, and frees the photo", async () => {
    const side = fc.integer({ min: 1, max: 9000 });
    await fc.assert(
      fc.property(side, side, side, async (width, height, longEdge) => {
        const { canvases, close } = stubBrowser({ width, height });
        const blob = await createThumbnail(photo, "image/jpeg", longEdge);
        expect(blob?.type).toBe("image/webp");
        expect(canvases).toEqual([fitSize(width, height, longEdge)]);
        expect(close).toHaveBeenCalledOnce();
      }),
    );
  });

  it("is nothing for a file that is not an image", async () => {
    stubBrowser({ width: 1, height: 1 });
    const type = "application/pdf";
    const file = new File([], "scan.pdf", { type });
    expect(await createThumbnail(file, type, 10)).toBeNull();
  });
});
