import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fitSize } from "./graph/plan";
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

const photo = { file: new Blob([]), mimeType: "image/jpeg" };

describe("createThumbnail", () => {
  it("is a WebP of the size that fits, and frees the photo", async () => {
    const side = fc.integer({ min: 1, max: 9000 });
    await fc.assert(
      fc.property(side, side, side, async (width, height, longEdge) => {
        const { canvases, close } = stubBrowser({ width, height });
        const blob = await Effect.runPromise(
          createThumbnail(photo, longEdge),
        );
        expect(blob.type).toBe("image/webp");
        expect(canvases).toEqual([fitSize(width, height, longEdge)]);
        expect(close).toHaveBeenCalledOnce();
      }),
    );
  });

  it("says so when the browser cannot decode the photo", async () => {
    stubBrowser({ width: 1, height: 1 });
    vi.stubGlobal("createImageBitmap", async () => {
      throw new Error("The source image could not be decoded.");
    });
    const error = await Effect.runPromise(
      Effect.flip(createThumbnail(photo, 10)),
    );
    expect(error).toMatchObject({
      _tag: "UnreadablePhoto",
      message: "The source image could not be decoded.",
    });
  });
});
