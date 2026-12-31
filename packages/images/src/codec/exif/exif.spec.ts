import type { TiffFixture } from "../../testings/exif";
import type { ExifType } from "./exif";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff } from "../../testings/exif";
import {
  AsciiExifType,
  ByteExifType,
  ExifDataView,
  ExifOffsetTagId,
  isContainer,
  LensModelTagId,
  LongExifType,
  ModelTagId,
  RationalExifType,
  ShortExifType,
  sizeOf,
  SLongExifType,
  SRationalExifType,
} from "./exif";

const Orientation = 0x0112;

/** The reader trims text, as cameras pad it with spaces. */
const word = fc
  .string({ unit: "grapheme-ascii", maxLength: 40 })
  .map((value) => value.trim());
const tiff: fc.Arbitrary<TiffFixture> = fc.record({
  littleEndian: fc.boolean(),
  entries: fc.tuple(
    fc.record({ tag: fc.constant(ModelTagId), value: word }),
    fc.record({ tag: fc.constant(Orientation), value: fc.nat(0xffff) }),
  ),
  nested: fc.tuple(
    fc.record({ tag: fc.constant(LensModelTagId), value: word }),
  ),
});

const open = (bytes: Uint8Array) =>
  new ExifDataView(new Uint8Array(bytes).buffer);

describe("getTagEntries", () => {
  it("reads every tag of both directories, in either byte order", async () => {
    await fc.assert(
      fc.property(tiff, (fixture) => {
        const view = open(buildTiff(fixture));
        expect(view.isLittleEndian()).toBe(fixture.littleEndian);
        const tags = view
          .getTagEntries()
          .filter(({ tagId }) => tagId !== ExifOffsetTagId);
        expect(tags).toEqual(
          [...fixture.entries, ...fixture.nested!].map(({ tag, value }) => ({
            tagId: tag,
            value,
          })),
        );
      }),
    );
  });

  it("ends, and does not throw, whatever the damage", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), { maxLength: 8 });
    await fc.assert(
      fc.property(tiff, damage, fc.nat(), (fixture, changes, cut) => {
        const bytes = buildTiff(fixture);
        for (const [at, value] of changes) bytes[at % bytes.length] = value;
        const size = cut % (bytes.length + 1);
        expect(() => open(bytes).getTagEntries()).not.toThrow();
        expect(() =>
          open(bytes.subarray(0, size)).getTagEntries(),
        ).not.toThrow();
      }),
      { numRuns: 2000 },
    );
  });

  it("reads a directory that points at itself once", () => {
    const entries = [{ tag: ExifOffsetTagId, value: 8 }];
    const bytes = buildTiff({ littleEndian: true, entries });
    expect(open(bytes).getTagEntries()).toHaveLength(1);
  });
});

describe("getValue", () => {
  const types = [
    [ShortExifType, "Uint16", fc.nat(0xffff)],
    [LongExifType, "Uint32", fc.nat(0xffffffff)],
  ] as const;
  const ratios = [
    [RationalExifType, "Uint32", fc.nat(0xffffffff)],
    [SRationalExifType, "Int32", fc.integer()],
  ] as const;

  it.each(types)("reads type %i as a %s", async (type, native, value) => {
    await fc.assert(
      fc.property(value, fc.boolean(), (expected, le) => {
        const view = open(new Uint8Array(8));
        view[`set${native}`](2, expected, le);
        expect(view.getValue(2, type, le)).toBe(expected);
      }),
    );
  });

  it.each(ratios)(
    "reads type %i as a ratio of %s",
    async (type, native, value) => {
      await fc.assert(
        fc.property(value, value, fc.boolean(), (above, below, le) => {
          const view = open(new Uint8Array(8));
          view[`set${native}`](0, above, le);
          view[`set${native}`](4, below, le);
          expect(view.getValue(0, type, le)).toBe(above / below);
        }),
      );
    },
  );

  it("reads nothing of the types that hold several values", () => {
    expect(open(new Uint8Array(8)).getValue(0, ByteExifType)).toBeNull();
  });
});

describe("getContainer", () => {
  it("gives text up to its NUL, and bytes as they are", async () => {
    await fc.assert(
      fc.property(word, fc.uint8Array({ maxLength: 8 }), (text, rest) => {
        const encoded = new TextEncoder().encode(text);
        const bytes = new Uint8Array([...encoded, 0, ...rest]);
        const view = open(bytes);
        expect(view.getContainer(0, AsciiExifType, bytes.length)).toBe(text);
        const raw = view.getContainer(0, ByteExifType, bytes.length);
        expect(new Uint8Array(raw as ArrayBuffer)).toEqual(bytes);
        expect(view.getContainer(0, LongExifType, 1)).toBeNull();
      }),
    );
  });
});

describe("type helpers", () => {
  const sizes: ReadonlyArray<readonly [ExifType, number]> = [
    [ByteExifType, 1],
    [AsciiExifType, 1],
    [ShortExifType, 2],
    [LongExifType, 4],
    [SLongExifType, 4],
    [RationalExifType, 8],
    [SRationalExifType, 8],
  ];

  it.each(sizes)("type %i takes %i bytes", (type, size) => {
    expect(sizeOf(type)).toBe(size);
    expect(isContainer(type)).toBe(size === 1);
  });

  it("gives an unknown type no size", () => {
    expect(sizeOf(7 as ExifType)).toBe(0);
  });
});
