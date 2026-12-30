import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readPreview, readRawPreview } from "./preview";
import { RafDataView } from "./raf/raf";
import { buildRaf, XTrans } from "./raf/raf-fixture";

const read = (file: File, mimeType: string) =>
  Effect.runPromise(Effect.result(readPreview({ mimeType, file })));

describe("readPreview", () => {
  it("takes the JPEG out of a RAF, byte for byte", async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 64 }), async (jpeg) => {
        const raf = buildRaf({
          ...{
            width: 6,
            height: 6,
            data: new Uint16Array(36),
            pattern: XTrans,
          },
          ...{ crop: { x: 0, y: 0, width: 6, height: 6 }, black: 0 },
          ...{ whiteBalance: [1, 1, 1], jpeg },
        });
        const result = await read(new File([raf], "a"), "image/x-fujifilm-raf");
        if (jpeg.length === 0) {
          expect(result).toMatchObject({
            failure: { _tag: "UnreadablePhoto" },
          });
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

  it("loads the header and the JPEG, and nothing else", async () => {
    await fc.assert(
      fc.property(
        fc.uint8Array({ minLength: 1, maxLength: 64 }),
        async (jpeg) => {
          const raf = new Blob([
            buildRaf({
              ...{ width: 6, height: 6, data: new Uint16Array(36) },
              ...{ crop: { x: 0, y: 0, width: 6, height: 6 }, black: 0 },
              ...{ whiteBalance: [1, 1, 1], jpeg },
            }),
          ]);
          let loaded = 0;
          const preview = await Effect.runPromise(
            readRawPreview("image/x-fujifilm-raf", ({ start, end }) =>
              Effect.sync(() => {
                loaded += end - start;
                return raf.slice(start, end);
              }),
            ),
          );
          expect(preview.size).toBe(jpeg.length);
          expect(loaded).toBe(108 + jpeg.length);
        },
      ),
    );
  });

  it("refuses a RAF that was cut off anywhere before its JPEG ends", async () => {
    const jpeg = new Uint8Array(16).fill(1);
    const raf = buildRaf({
      ...{ width: 6, height: 6, data: new Uint16Array(36), jpeg },
      ...{ crop: { x: 0, y: 0, width: 6, height: 6 }, black: 0 },
      ...{ whiteBalance: [1, 1, 1] },
    });
    const { end } = new RafDataView(raf.buffer).getJpegRange()!;
    await fc.assert(
      fc.property(fc.nat({ max: end - 1 }), async (length) => {
        const file = new File([raf.slice(0, length)], "a");
        expect(await read(file, "image/x-fujifilm-raf")).toMatchObject({
          failure: { _tag: "UnreadablePhoto" },
        });
      }),
    );
  });

  it("gives any other file as it is, without copying it", async () => {
    const file = new File([new Uint8Array(4)], "a.png", { type: "image/png" });
    const result = await read(file, "image/png");
    expect(Result.getOrThrow(result)).toBe(file);
  });
});
