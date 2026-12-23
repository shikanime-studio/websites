import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ModelTagId } from "./exif";
import { buildTiff, wrapJpeg, wrapPng, wrapWebp } from "./exif-fixture";
import {
  createImageDataView,
  JpegDataView,
  PngDataView,
  TiffDataView,
  WebPDataView,
} from "./img";
import { RafDataView } from "./raf";

const source = (bytes: Uint8Array, mimeType: string | undefined) => ({
  mimeType,
  getFile: async () => new File([new Uint8Array(bytes)], "photo"),
});

const containers = [
  ["image/jpeg", JpegDataView, wrapJpeg],
  ["image/png", PngDataView, wrapPng],
  ["image/webp", WebPDataView, wrapWebp],
  ["image/tiff", TiffDataView, (tiff: Uint8Array) => tiff],
] as const;

const model = fc
  .string({ unit: "grapheme-ascii", maxLength: 40 })
  .map((value) => value.trim());
/** What comes before the EXIF, of odd and even lengths. */
const before = fc.uint8Array({ maxLength: 40 });

describe.each(containers)("%s", (mimeType, View, wrap) => {
  const build = (value: string, first: Uint8Array) =>
    wrap(
      buildTiff({ littleEndian: true, entries: [{ tag: ModelTagId, value }] }),
      new Uint8Array(first),
    );

  it("gives its EXIF, past whatever comes first", async () => {
    await fc.assert(
      fc.property(model, before, async (value, first) => {
        const view = await createImageDataView(
          source(build(value, first), mimeType),
        );
        expect(view).toBeInstanceOf(View);
        expect((view as JpegDataView<ArrayBuffer>).getExif()!.getTagEntries())
          .toEqual([{ tagId: ModelTagId, value }]);
      }),
    );
  });

  it("has none, or a part of it, when cut short", async () => {
    await fc.assert(
      fc.property(model, before, fc.nat(), (value, first, cut) => {
        const bytes = build(value, first);
        const part = new Uint8Array(bytes.subarray(0, cut % bytes.length));
        const view = new View(part.buffer);
        expect(() => view.getExif()?.getTagEntries()).not.toThrow();
      }),
      { numRuns: 300 },
    );
  });
});

describe("createImageDataView", () => {
  it("opens RAFs too, and nothing it does not know", async () => {
    const bytes = new Uint8Array(4);
    expect(
      await createImageDataView(source(bytes, "image/x-fujifilm-raf")),
    ).toBeInstanceOf(RafDataView);
    for (const type of ["image/avif", "text/plain", undefined]) {
      expect(await createImageDataView(source(bytes, type))).toBeNull();
    }
  });
});
