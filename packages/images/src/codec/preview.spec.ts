import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readPreview } from "./preview";
import { buildRaf, XTrans } from "./raf-fixture";

const read = (file: File, mimeType: string) =>
  Effect.runPromise(Effect.result(readPreview({ mimeType, file })));

describe("readPreview", () => {
  it("takes the JPEG out of a RAF, byte for byte", async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 64 }), async (jpeg) => {
        const raf = buildRaf({
          ...{ width: 6, height: 6, data: new Uint16Array(36), pattern: XTrans },
          ...{ crop: { x: 0, y: 0, width: 6, height: 6 }, black: 0 },
          ...{ whiteBalance: [1, 1, 1], jpeg },
        });
        const result = await read(new File([raf], "a"), "image/x-fujifilm-raf");
        if (jpeg.length === 0) {
          expect(result).toMatchObject({ failure: { _tag: "UnreadablePhoto" } });
          return;
        }
        const preview = Result.getOrThrow(result);
        expect(preview.type).toBe("image/jpeg");
        expect(new Uint8Array(await preview.arrayBuffer())).toEqual(
          new Uint8Array(jpeg),
        );
      }),
    );
  });

  it("gives any other file as it is, without copying it", async () => {
    const file = new File([new Uint8Array(4)], "a.png", { type: "image/png" });
    const result = await read(file, "image/png");
    expect(Result.getOrThrow(result)).toBe(file);
  });
});
