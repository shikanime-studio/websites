import type { Marks } from "./marks";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff } from "../../testings/exif";
import {
  anyMarks,
  buildJpeg,
  buildXmp,
  saidOf,
  xmpStyle,
} from "../../testings/marks";
import { readDirectory } from "../tiff-directory";
import { notesOfJpeg } from "./jpeg-notes";
import {
  marksOfXmp,
  RatingPercentTagId,
  RatingTagId,
  StarCounts,
} from "./marks";
import { readMarks } from "./read-marks";
import {
  changeBetween,
  changed,
  packetOfMarks,
  rateJpeg,
  ratePacket,
} from "./write-marks";
import { encodeXmp, fitXmp } from "./write-xmp";
import { decodeXmp } from "./xmp";

const read = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.runPromise(
    readMarks({ file: new Blob([bytes]), mimeType: "image/jpeg" }),
  );
const marksIn = (packet: Uint8Array) =>
  Result.getOrThrow(Result.flatMap(decodeXmp(packet), marksOfXmp));

const rated = (jpeg: Uint8Array, change: Marks) => {
  const how = Result.getOrThrow(rateJpeg(jpeg, change));
  return how ? changed(jpeg, how) : new Uint8Array(jpeg);
};

const Percents = [0, 1, 25, 50, 75, 99] as const;
const starCount = fc.constantFrom(...StarCounts);

/** Tags as a camera has them, in their order, one before and one behind. */
const exif = fc
  .record({
    littleEndian: fc.boolean(),
    maker: fc.string({ unit: "grapheme-ascii", maxLength: 12 }),
    stars: fc.option(fc.constantFrom(...StarCounts), { nil: undefined }),
    nested: fc.boolean(),
  })
  .map(({ littleEndian, maker, stars, nested }) =>
    buildTiff({
      littleEndian,
      entries: [
        { tag: 0x010f, value: maker },
        ...(stars === undefined
          ? []
          : [
              { tag: RatingTagId, value: stars },
              { tag: RatingPercentTagId, value: Percents[stars] },
            ]),
        ...(nested ? [] : [{ tag: 0x8825, value: "far" }]),
      ],
      ...(nested && { nested: [{ tag: 0x9003, value: "2026:12:30 20:00" }] }),
    }),
  );

const picture = fc
  .uint8Array({ minLength: 8, maxLength: 64 })
  .map((bytes) => new Uint8Array(bytes));
/** Whatever notes a photo has, with or without room for longer ones. */
const jpeg = fc
  .record({
    ...{ marks: anyMarks, style: xmpStyle, picture },
    exif: fc.option(exif, { nil: undefined }),
    hasXmp: fc.boolean(),
    room: fc.constantFrom(0, 40, 3000),
  })
  .map(({ marks, style, exif, hasXmp, room, picture }) => {
    const xmp = buildXmp(marks, style);
    const roomy = fitXmp(xmp, encodeXmp(xmp).length + room);
    return {
      ...{ picture, room, hasXmp },
      bytes: buildJpeg(
        {
          ...(exif && { exif }),
          ...(hasXmp && { xmp: Result.getOrThrow(roomy)! }),
        },
        undefined,
        picture,
      ),
    };
  });

describe("changeBetween", () => {
  it("is no more than what differs, and leads from one to the other", async () => {
    const bytes = fc.uint8Array({ max: 2, maxLength: 12 });
    await fc.assert(
      fc.property(bytes, bytes, (before, after) => {
        const change = changeBetween(before, after);
        if (!change) {
          expect([...after]).toEqual([...before]);
          return;
        }
        expect([...changed(before, change)]).toEqual([...after]);
        const { offset, length } = change;
        expect(before[offset] === after[offset]).toBe(false);
        expect(offset + length).toBeLessThanOrEqual(before.length);
      }),
    );
  });
});

describe("rateJpeg", () => {
  it("writes marks that are read again, and leaves the picture alone", async () => {
    await fc.assert(
      fc.asyncProperty(
        jpeg,
        anyMarks,
        async ({ bytes, picture, room, hasXmp }, change) => {
          const before = await read(bytes);
          const after = rated(bytes, change);
          expect(await read(after)).toEqual(saidOf({ ...before, ...change }));
          const end = [0xff, 0xda, 0, 2, ...picture, 0xff, 0xd9];
          expect([...after.slice(-end.length)]).toEqual(end);
          // Nothing moves where the packet has room.
          if (hasXmp && room > 1000) expect(after).toHaveLength(bytes.length);
          expect(rateJpeg(after, change)).toEqual(Result.succeed(null));
        },
      ),
    );
  });

  it("goes back to the same bytes with the stars from before", async () => {
    await fc.assert(
      fc.property(jpeg, starCount, starCount, ({ bytes }, one, other) => {
        // Once it has all it can have, only the values change.
        const full = rated(rated(bytes, { stars: 4 }), { stars: 3 });
        const first = rated(full, { stars: one });
        const second = rated(first, { stars: other });
        expect(rated(second, { stars: one })).toEqual(first);
      }),
    );
  });

  it("says the stars in EXIF as well, and all that was there", async () => {
    await fc.assert(
      fc.property(
        exif,
        fc.constantFrom(...StarCounts.slice(1)),
        (tiff, stars) => {
          const after = rated(buildJpeg({ exif: tiff }), { stars });
          const { body } = Result.getOrThrow(notesOfJpeg(after))!.exif!;
          const directoryOf = (bytes: Uint8Array) => {
            const view = new DataView(new Uint8Array(bytes).buffer);
            const isLittle = bytes[0] === 0x49;
            const start = view.getUint32(4, isLittle);
            return readDirectory(view, start, { isLittle });
          };
          const [then, now] = [directoryOf(tiff), directoryOf(body)];
          expect(now.tags).toEqual(
            new Map([
              ...then.tags,
              [RatingTagId, [stars]],
              ...(then.tags.has(RatingPercentTagId)
                ? [[RatingPercentTagId, [Percents[stars]]] as const]
                : []),
            ]),
          );
          expect([...now.entries.keys()]).toEqual(
            [...now.entries.keys()].sort((a, b) => a - b),
          );
          expect(now.damaged.size).toBe(0);
        },
      ),
    );
  });

  it("keeps the list of other pictures right", async () => {
    await fc.assert(
      fc.property(
        ...[exif, anyMarks, fc.boolean(), fc.constantFrom(...StarCounts)],
        (tiff, marks, hasXmp, stars) => {
          const style = {
            ...{ isElement: false, other: "", hasPick: true },
            ...({ xmp: "xmp", quote: '"' } as const),
          };
          const plain = buildJpeg({
            exif: tiff,
            ...(hasXmp && { xmp: buildXmp(marks, style) }),
          });
          const list = new Uint8Array(4 + 8 + 2 + 12 + 4 + 32);
          const view = new DataView(list.buffer);
          list.set(new TextEncoder().encode("MPF\0MM"));
          view.setUint16(6, 42);
          view.setUint32(8, 8);
          view.setUint16(12, 1);
          view.setUint16(14, 0xb002);
          view.setUint16(16, 7);
          view.setUint32(18, 32);
          view.setUint32(22, 26);
          const segment = [0xff, 0xe2, 0, list.length + 2, ...list];
          const size = plain.length + segment.length;
          const at = Result.getOrThrow(notesOfJpeg(plain))!.end;
          const second = [0xff, 0xd8, 1, 2, 3];
          const build = () => {
            const bytes = new Uint8Array(size + second.length);
            bytes.set(plain.subarray(0, at));
            bytes.set(segment, at);
            bytes.set(plain.subarray(at), at + segment.length);
            bytes.set(second, size);
            const all = new DataView(bytes.buffer);
            // Counted from behind "MPF".
            const from = at + 8;
            const first = from + 26;
            all.setUint32(first + 4, size);
            all.setUint32(first + 16 + 4, second.length);
            all.setUint32(first + 16 + 8, size - from);
            return bytes;
          };
          const after = rated(build(), { stars });
          const notes = Result.getOrThrow(notesOfJpeg(after))!;
          const from = notes.pictures!.start + 8;
          const all = new DataView(after.buffer);
          const second1 = from + all.getUint32(from + 26 + 16 + 8);
          expect([...after.subarray(second1)]).toEqual(second);
          expect(all.getUint32(from + 26 + 4)).toBe(second1);
        },
      ),
    );
  });

  it("changes nothing of what is damaged, or the marks alone", async () => {
    const damage = fc.record({
      at: fc.nat(),
      length: fc.nat(20),
      put: fc.uint8Array({ maxLength: 20 }),
    });
    await fc.assert(
      fc.asyncProperty(
        jpeg,
        damage,
        anyMarks,
        async ({ bytes }, { at, length, put }, change) => {
          const offset = at % bytes.length;
          const hurt = changed(bytes, {
            offset,
            length: Math.min(length, bytes.length - offset),
            bytes: new Uint8Array(put),
          });
          const how = rateJpeg(hurt, change);
          if (Result.isFailure(how) || !how.success) return;
          const after = changed(hurt, how.success);
          const { end } = Result.getOrThrow(notesOfJpeg(hurt))!;
          const rest = hurt.subarray(end);
          expect(after.subarray(-rest.length)).toEqual(rest);
          expect(await read(after)).toMatchObject(saidOf(change));
        },
      ),
      { numRuns: 500 },
    );
  });
});

describe("ratePacket", () => {
  it("changes the marks of a packet, or makes one", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[anyMarks, xmpStyle, anyMarks, fc.boolean()],
        async (marks, style, change, hasFile) => {
          const before = hasFile
            ? encodeXmp(buildXmp(marks, style))
            : Result.getOrThrow(packetOfMarks(marks));
          expect(marksIn(before)).toEqual(saidOf(marks));
          const how = Result.getOrThrow(ratePacket(before, change));
          const after = how ? changed(before, how) : before;
          expect(marksIn(after)).toEqual(saidOf({ ...marks, ...change }));
        },
      ),
    );
  });

  it("takes a photo back that the standard's way rejected", async () => {
    const xml = (rating: number) =>
      `<r:RDF xmlns:r="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><r:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:Rating="${rating}"/></r:RDF>`;
    await fc.assert(
      fc.asyncProperty(anyMarks, async (change) => {
        const before = encodeXmp(xml(-1));
        const how = Result.getOrThrow(ratePacket(before, change));
        const after = how ? changed(before, how) : before;
        expect(marksIn(after)).toMatchObject({
          ...saidOf({ flag: "rejected", ...change }),
        });
      }),
    );
  });
});
