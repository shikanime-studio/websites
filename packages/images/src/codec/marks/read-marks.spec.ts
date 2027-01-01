import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMoment } from "../../testings/details";
import { buildTiff } from "../../testings/exif";
import {
  anyMarks,
  buildJpeg,
  buildXmp,
  saidOf,
  xmpStyle,
} from "../../testings/marks";
import { tiffWith } from "../../testings/tiff-with-notes";
import { putDetailsInPacket } from "../details/write-details";
import { RatingTagId, StarCounts } from "./marks";
import { readMarks, readNoted, readSidecarNoted } from "./read-marks";
import { changed } from "./write-notes";
import { encodeXmp } from "./write-xmp";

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
          const said = hasXmp ? saidOf(marks) : {};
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
          expect(await read(late)).toEqual(saidOf(marks));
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
    /** A photo without notes begins with its picture, and is a fine one. */
    const isPicture = (bytes: Uint8Array) =>
      bytes[0] === 0xff && bytes[bytes.findIndex((b) => b !== 0xff)] === 0xda;
    const note = (jpeg: Uint8Array) => jpeg.subarray(2 + 9, -(4 + 8 + 2));
    await fc.assert(
      fc.property(
        fc.option(xmpStyle),
        fc.uint8Array().filter((bytes) => !isPicture(bytes)),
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

describe("readNoted", () => {
  it("says when a photo was taken, by a clock that was set", async () => {
    const date = fc.date({
      ...{ min: new Date(1990, 0), max: new Date(2090, 0) },
      noInvalidDate: true,
    });
    const two = (value: number) => `${value}`.padStart(2, "0");
    await fc.assert(
      fc.asyncProperty(date, fc.boolean(), async (date, isSet) => {
        const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
        const time = [date.getHours(), date.getMinutes(), date.getSeconds()];
        const value = isSet
          ? `${day.map(two).join(":")} ${time.map(two).join(":")}`
          : "0000:00:00 00:00:00";
        const exif = buildTiff({
          ...{ littleEndian: true, entries: [] },
          nested: [{ tag: 0x9003, value }],
        });
        const file = new Blob([buildJpeg({ exif })]);
        const noted = await runPromise(
          readNoted({ file, mimeType: "image/jpeg" }),
        );
        const seconds = Math.floor(date.getTime() / 1000) * 1000;
        expect(noted.takenAt).toBe(isSet ? seconds : undefined);
      }),
    );
  });
});

describe("readSidecarNoted", () => {
  it("reads the notes of the TIFF beside a photo, and its date", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[anyMarks, xmpStyle, fc.boolean(), fc.option(anyMoment)],
        async (marks, style, isLittle, takenAt) => {
          const packet = encodeXmp(buildXmp(marks, style));
          const how = takenAt && putDetailsInPacket(packet, { takenAt });
          const change = how && Result.getOrThrow(how);
          const dated = change ? changed(packet, change) : packet;
          const file = new Blob([tiffWith(dated, { isLittle })]);
          expect(await runPromise(readSidecarNoted(file))).toEqual({
            marks: saidOf(marks),
            ...(takenAt && { takenAt: new Date(takenAt).getTime() }),
          });
        },
      ),
    );
  });
});
