import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff, wrapJpeg } from "../../testings/exif";
import { buildRaf, XTrans } from "../../testings/raf";
import { ModelTagId } from "./exif";
import { readExif } from "./exif-read";

const read = (bytes: Uint8Array<ArrayBuffer>, mimeType: string) =>
  Effect.runPromise(readExif({ mimeType, file: new Blob([bytes]) }));

const flat = (jpeg?: Uint8Array) =>
  buildRaf({
    ...{ width: 6, height: 6, data: new Uint16Array(36), pattern: XTrans },
    ...{ crop: { x: 0, y: 0, width: 6, height: 6 }, black: 0 },
    ...{ whiteBalance: [1, 1, 1], ...(jpeg && { jpeg }) },
  });

describe("readExif", () => {
  it("finds the same tags in a JPEG and in the RAF around it", async () => {
    const model = fc.stringMatching(/^[\w-]{1,30}$/);
    await fc.assert(
      fc.property(model, async (value) => {
        const entries = [{ tag: ModelTagId, value }];
        const jpeg = wrapJpeg(buildTiff({ littleEndian: true, entries }));
        const tags = [{ tagId: ModelTagId, value }];
        expect(await read(jpeg, "image/jpeg")).toEqual(tags);
        expect(await read(flat(jpeg), "image/x-fujifilm-raf")).toEqual(tags);
      }),
    );
  });

  it("finds none in a RAF without a JPEG, and in other files", async () => {
    expect(await read(flat(), "image/x-fujifilm-raf")).toEqual([]);
    expect(await read(new Uint8Array(4), "image/jpeg")).toEqual([]);
    expect(await read(new Uint8Array(4), "text/plain")).toEqual([]);
  });
});
