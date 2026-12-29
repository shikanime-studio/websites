import type { ExifTagEntry } from "./exif";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  AsciiExifType,
  ExifOffsetTagId,
  RationalExifType,
  ShortExifType,
} from "./exif";
import { wrapJpeg } from "./exif-fixture";
import { readExif } from "./exif-read";
import { keptTags, withExif } from "./exif-write";

const word = fc
  .string({ unit: "grapheme-ascii", minLength: 1, maxLength: 40 })
  .map((value) => value.trim())
  .filter((value) => value !== "" && !value.includes("\0"));
const shutter = fc.integer({ min: 1, max: 32000 }).map((n) => 1 / n);
const thousandths = fc.integer({ min: 0, max: 1e6 }).map((n) => n / 1000);

/** Some of the tags that are kept, each with a value of its type. */
const kept = fc
  .record(
    Object.fromEntries(
      Array.from(keptTags, ([tagId, type]) => {
        if (type === AsciiExifType) return [tagId, word];
        if (type === ShortExifType) return [tagId, fc.nat(0xffff)];
        if (type === RationalExifType) {
          return [tagId, fc.oneof(shutter, thousandths)];
        }
        return [
          tagId,
          fc.oneof(
            thousandths,
            thousandths.map((n) => 0 - n),
          ),
        ];
      }),
    ) as Record<string, fc.Arbitrary<string | number>>,
    { requiredKeys: [] },
  )
  .map((tags): ExifTagEntry[] =>
    Object.entries(tags).map(([id, value]) => ({ tagId: Number(id), value })),
  );

/** What must stay behind, such as a place, a maker note or a thumbnail. */
const dropped = fc.array(
  fc.record({
    tagId: fc.nat(0xffff).filter((id) => !keptTags.has(id)),
    value: fc.oneof(fc.nat(), fc.string(), fc.constant(new ArrayBuffer(9))),
  }),
);

const plain = new Uint8Array(wrapJpeg(new Uint8Array(0)));
const jpeg = new Blob([plain], { type: "image/jpeg" });
const read = (file: Blob) =>
  Effect.runPromise(readExif({ file, mimeType: "image/jpeg" }));

const sorted = (tags: readonly ExifTagEntry[]) =>
  [...tags].sort((a, b) => a.tagId - b.tagId);

describe("withExif", () => {
  it("keeps the tags that are listed, and nothing else", async () => {
    await fc.assert(
      fc.property(kept, dropped, async (tags, others) => {
        const written = await read(withExif(jpeg, [...others, ...tags]));
        const found = sorted(
          written.filter(({ tagId }) => tagId !== ExifOffsetTagId),
        );
        const expected = sorted(tags);
        expect(found.map(({ tagId }) => tagId)).toEqual(
          expected.map(({ tagId }) => tagId),
        );
        found.forEach(({ value }, i) => {
          const before = expected[i]!.value;
          if (typeof before === "number") {
            const error = Math.abs((value as number) - before);
            expect(error).toBeLessThanOrEqual(1e-4 * Math.abs(before) + 1e-9);
          } else {
            expect(value).toBe(before);
          }
        });
      }),
    );
  });

  it("changes no byte of the picture", async () => {
    await fc.assert(
      fc.property(kept, async (tags) => {
        const file = withExif(jpeg, tags);
        expect(file.type).toBe("image/jpeg");
        const bytes = new Uint8Array(await file.arrayBuffer());
        const added = bytes.length - plain.length;
        expect(added > 0).toBe(tags.length > 0);
        expect([...bytes.slice(0, 2), ...bytes.slice(2 + added)]).toEqual([
          ...plain,
        ]);
      }),
    );
  });
});
