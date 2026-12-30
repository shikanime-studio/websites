import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildTiff } from "./exif/exif-fixture";
import { readDirectory, textOf } from "./tiff-directory";

const word = fc.string({ unit: "grapheme-ascii", maxLength: 40 });
const file = fc.record({
  littleEndian: fc.boolean(),
  entries: fc.uniqueArray(
    fc.record({
      tag: fc.nat(0xffff).filter((tag) => tag !== 0x8769),
      value: fc.oneof(word, fc.nat(0xffff)),
    }),
    { selector: ({ tag }) => tag, maxLength: 8 },
  ),
});
const viewOf = ({ buffer, byteOffset, byteLength }: Uint8Array) =>
  new DataView(buffer, byteOffset, byteLength);

describe("readDirectory", () => {
  it("reads every entry, and says where it is", async () => {
    await fc.assert(
      fc.property(file, fc.nat(8), (fixture, origin) => {
        const isLittle = fixture.littleEndian;
        // Only the part from the directory on, whose offsets stay the same.
        const view = viewOf(buildTiff(fixture).subarray(origin));
        const options = { isLittle, origin };
        const found = readDirectory(view, 8 - origin, options);
        expect(found.next).toBe(0);
        expect(found.damaged.size).toBe(0);
        expect(found.tags.size).toBe(fixture.entries.length);
        fixture.entries.forEach(({ tag, value }, i) => {
          if (typeof value === "number") {
            expect(found.tags.get(tag)).toEqual([value]);
          } else {
            expect(textOf(found.tags, tag)).toBe(value.trim());
          }
          const { at, count, valueAt } = found.entries.get(tag)!;
          expect(at).toBe(8 - origin + 2 + i * 12);
          expect(view.getUint16(at, isLittle)).toBe(tag);
          expect(count).toBe(found.tags.get(tag)!.length);
          expect(valueAt).toBeLessThanOrEqual(view.byteLength);
        });
      }),
    );
  });

  it("leaves out what is too long, and names what leads out of the file", async () => {
    const far = fc.integer({ min: 0x1000, max: 0x7fffffff });
    await fc.assert(
      fc.property(fc.boolean(), far, fc.boolean(), (isLittle, by, isCount) => {
        const entries = [{ tag: 0x0110, value: "a longer text" }];
        const view = viewOf(buildTiff({ littleEndian: isLittle, entries }));
        const short = readDirectory(view, 8, { isLittle, longest: 4 });
        expect(short.tags.size + short.damaged.size).toBe(0);
        view.setUint32(8 + 2 + (isCount ? 4 : 8), by, isLittle);
        const damaged = readDirectory(view, 8, { isLittle });
        expect([...damaged.damaged]).toEqual([0x0110]);
        expect(damaged.tags.size).toBe(0);
      }),
    );
  });

  it("answers any damage, or says that it is outside", async () => {
    await fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 200 }),
        fc.nat(250),
        fc.boolean(),
        (bytes, start, isLittle) => {
          try {
            const { tags } = readDirectory(viewOf(bytes), start, { isLittle });
            for (const [, numbers] of tags) {
              expect(numbers.length).toBeLessThanOrEqual(bytes.length);
            }
          } catch (error) {
            expect(error).toBeInstanceOf(RangeError);
          }
        },
      ),
      { numRuns: 1000 },
    );
  });
});
