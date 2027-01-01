import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anySaid } from "../../testings/details";
import { buildTiff } from "../../testings/exif";
import { buildJpeg, buildXmp, xmpStyle } from "../../testings/marks";
import { notesOfJpeg } from "../marks/jpeg-notes";
import { readMarks } from "../marks/read-marks";
import { emptyPacket } from "../marks/write-marks";
import { changed } from "../marks/write-notes";
import { NoDetails } from "./details";
import { detailsOfPacket, readDetails } from "./read-details";
import { putDetailsInJpeg, putDetailsInPacket } from "./write-details";

const sourceOf = (bytes: Uint8Array<ArrayBuffer>) => ({
  ...{ file: new Blob([bytes]), mimeType: "image/jpeg" },
});
const read = async (bytes: Uint8Array<ArrayBuffer>) => ({
  ...NoDetails,
  ...(await Effect.runPromise(readDetails(sourceOf(bytes)))),
});

const exif = fc
  .tuple(fc.boolean(), fc.string({ unit: "grapheme-ascii", maxLength: 12 }))
  .map(([littleEndian, maker]) =>
    buildTiff({
      ...{ littleEndian, entries: [{ tag: 0x010f, value: maker }] },
      nested: [{ tag: 0x9003, value: "2026:12:30 20:00:00" }],
    }),
  );
/** Whatever notes a photo has. */
const jpeg = fc
  .record({
    exif: fc.option(exif, { nil: undefined }),
    style: fc.option(xmpStyle),
    picture: fc.uint8Array({ minLength: 8, maxLength: 64 }),
  })
  .map(({ exif, style, picture }) => ({
    picture,
    bytes: buildJpeg(
      {
        ...(exif && { exif }),
        ...(style && { xmp: buildXmp({ stars: 4 }, style) }),
      },
      undefined,
      picture,
    ),
  }));

const put = (
  bytes: Uint8Array<ArrayBuffer>,
  said: Parameters<typeof putDetailsInPacket>[1],
) => {
  const how = Result.getOrThrow(putDetailsInJpeg(bytes, said));
  return how ? changed(bytes, how) : bytes;
};

describe("putDetailsInJpeg", () => {
  it("writes what is read again, and leaves the picture and the stars", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[jpeg, anySaid, anySaid],
        async ({ bytes, picture }, first, second) => {
          const before = await read(bytes);
          const after = put(put(bytes, first), second);
          expect(await read(after)).toEqual({ ...before, ...first, ...second });
          const end = [0xff, 0xda, 0, 2, ...picture, 0xff, 0xd9];
          expect([...after.slice(-end.length)]).toEqual(end);
          expect(await Effect.runPromise(readMarks(sourceOf(after)))).toEqual(
            await Effect.runPromise(readMarks(sourceOf(bytes))),
          );
          expect(putDetailsInJpeg(after, second)).toEqual(Result.succeed(null));
        },
      ),
    );
  });

  it("leaves nothing of a place that was taken out", async () => {
    await fc.assert(
      fc.asyncProperty(jpeg, anySaid, async ({ bytes }, said) => {
        const after = put(put(bytes, said), NoDetails);
        expect(await read(after)).toEqual(NoDetails);
        const text = new TextDecoder("latin1").decode(after);
        expect(text).not.toContain("GPSL");
      }),
    );
  });

  it("puts a place where cameras do, and adds no XMP for it", async () => {
    await fc.assert(
      fc.property(exif, anySaid, (tiff, { place }) => {
        fc.pre(Boolean(place));
        const after = put(buildJpeg({ exif: tiff }), { place: place! });
        const notes = Result.getOrThrow(notesOfJpeg(after))!;
        expect(notes.xmp).toBeNull();
        expect(notes.exif).not.toBeNull();
      }),
    );
  });

  it("keeps in XMP what is too long for EXIF", async () => {
    const long = fc.integer({ min: 20_000, max: 50_000 });
    await fc.assert(
      fc.asyncProperty(exif, long, anySaid, async (tiff, length, said) => {
        const filler = { tag: 0x010e, value: "x".repeat(60_000) };
        const full = buildJpeg({
          exif: buildTiff({ littleEndian: true, entries: [filler] }),
        });
        const change = { ...said, author: "y".repeat(length) };
        const { description: _, ...others } = change;
        const after = put(full, others);
        expect(await read(after)).toEqual({
          ...(await read(full)),
          ...others,
        });
        expect(tiff.length).toBeGreaterThan(0);
      }),
      { numRuns: 10 },
    );
  });

  it("changes nothing of what is damaged, or the details alone", async () => {
    const damage = fc.record({
      ...{ at: fc.nat(), length: fc.nat(20) },
      bytes: fc.uint8Array({ maxLength: 20 }),
    });
    await fc.assert(
      fc.asyncProperty(jpeg, damage, anySaid, async (photo, hurt, said) => {
        const offset = hurt.at % photo.bytes.length;
        const bytes = changed(photo.bytes, {
          offset,
          length: Math.min(hurt.length, photo.bytes.length - offset),
          bytes: new Uint8Array(hurt.bytes),
        });
        const how = putDetailsInJpeg(bytes, said);
        if (Result.isFailure(how) || !how.success) return;
        const { end } = Result.getOrThrow(notesOfJpeg(bytes))!;
        const after = changed(bytes, how.success);
        const rest = bytes.subarray(end);
        expect(after.subarray(-rest.length)).toEqual(rest);
        expect(await read(after)).toMatchObject(said);
      }),
      { numRuns: 500 },
    );
  });
});

describe("putDetailsInPacket", () => {
  it("also says what there is none of", async () => {
    await fc.assert(
      fc.property(anySaid, anySaid, (first, second) => {
        const after = [first, second].reduce<Uint8Array>((packet, said) => {
          const how = Result.getOrThrow(putDetailsInPacket(packet, said));
          return how ? changed(packet, how) : packet;
        }, emptyPacket);
        expect(Result.getOrThrow(detailsOfPacket(after))).toEqual({
          ...first,
          ...second,
        });
      }),
    );
  });
});
