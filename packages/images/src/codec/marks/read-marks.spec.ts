import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff } from "../exif/exif-fixture";
import { RatingTagId, StarCounts } from "./marks";
import { anyMarks, buildJpeg, buildXmp, xmpStyle } from "./marks-fixture";
import { readMarks, readSidecarMarks } from "./read-marks";

const { runPromise } = Effect;
const reading = (bytes: Uint8Array<ArrayBuffer>) =>
  readMarks({ file: new Blob([bytes]), mimeType: "image/jpeg" });
const read = (bytes: Uint8Array<ArrayBuffer>) => runPromise(reading(bytes));
const tryRead = (bytes: Uint8Array<ArrayBuffer>) =>
  runPromise(Effect.result(reading(bytes)));
const stars = fc.option(fc.constantFrom(...StarCounts), { nil: undefined });

describe("readMarks", () => {
  it("goes by XMP, and by EXIF for the stars that XMP doesn't have", async () => {
    await fc.assert(
      fc.property(
        ...[anyMarks, xmpStyle, stars, fc.boolean(), fc.boolean()],
        async (marks, style, inExif, littleEndian, hasXmp) => {
          const entries =
            inExif === undefined ? [] : [{ tag: RatingTagId, value: inExif }];
          const jpeg = buildJpeg({
            exif: buildTiff({ littleEndian, entries }),
            ...(hasXmp && { xmp: buildXmp(marks, style) }),
          });
          const said = hasXmp ? marks : {};
          const expected = said.stars ?? inExif;
          expect(await read(jpeg)).toEqual({
            ...said,
            ...(expected !== undefined && { stars: expected }),
          });
        },
      ),
    );
  });

  it("finds notes that come late", async () => {
    /** A whole segment of something else, which readers must step over. */
    const other = [0xff, 0xe2, 0xff, 0xff, ...new Uint8Array(0xfffd)];
    await fc.assert(
      fc.property(
        anyMarks,
        xmpStyle,
        fc
          .array(fc.constant(other), { maxLength: 6 })
          .map((segments) => segments.flat()),
        async (marks, style, before) => {
          const notes = buildJpeg({ xmp: buildXmp(marks, style) });
          const late = new Uint8Array([
            ...notes.subarray(0, 2),
            ...before,
            ...notes.subarray(2),
          ]);
          expect(await read(late)).toEqual(marks);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("believes nothing of a photo that is cut in its notes", async () => {
    await fc.assert(
      fc.property(anyMarks, xmpStyle, fc.nat(), async (marks, style, cut) => {
        const whole = buildJpeg({ xmp: buildXmp(marks, style) });
        // The marker of the picture, its length, the picture and the end.
        const notes = whole.length - (4 + 8 + 2);
        const part = whole.slice(0, cut % notes);
        expect((await tryRead(part))._tag).toBe("Failure");
      }),
    );
  });

  it("refuses notes that are there twice, and other bytes", async () => {
    const note = (jpeg: Uint8Array) => jpeg.subarray(2 + 9, -(4 + 8 + 2));
    await fc.assert(
      fc.property(
        fc.option(xmpStyle),
        fc.uint8Array(),
        async (style, other) => {
          const one = style
            ? { xmp: buildXmp({}, style) }
            : { exif: buildTiff({ littleEndian: true, entries: [] }) };
          const jpeg = buildJpeg(one);
          const twice = new Uint8Array([
            ...jpeg.subarray(0, 2 + 9),
            ...[...note(jpeg), ...note(jpeg)],
            ...jpeg.subarray(-(4 + 8 + 2)),
          ]);
          expect((await tryRead(twice))._tag).toBe("Failure");
          const bytes = new Uint8Array([0xff, 0xd8, ...other]);
          expect((await tryRead(bytes))._tag).toBe("Failure");
        },
      ),
    );
  });
});

describe("readSidecarMarks", () => {
  it("reads the file beside a photo, also after a byte order mark", async () => {
    await fc.assert(
      fc.property(
        anyMarks,
        xmpStyle,
        fc.boolean(),
        async (marks, style, bom) => {
          const file = new Blob([bom ? "\uFEFF" : "", buildXmp(marks, style)]);
          expect(await runPromise(readSidecarMarks(file))).toEqual(marks);
        },
      ),
    );
  });
});
