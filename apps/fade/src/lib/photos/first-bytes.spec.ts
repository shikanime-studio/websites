import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { typeByFirstBytes, typeOfBytes } from "./first-bytes";

const bytesOf = (text: string) =>
  Uint8Array.from(text, (letter) => letter.charCodeAt(0));

const joined = (...parts: readonly Uint8Array[]) =>
  Uint8Array.from(parts.flatMap((part) => [...part]));

const rest = fc.uint8Array({ maxLength: 64 });

const known = fc.constantFrom<readonly [string, string]>(
  ["\xFF\xD8\xFF", "image/jpeg"],
  ["\x89PNG\r\n\x1A\n", "image/png"],
  ["GIF89a", "image/gif"],
  ["RIFF\x01\x02\x03\x04WEBP", "image/webp"],
  ["\0\0\0\x18ftypavif", "image/avif"],
  ["\0\0\0\x18ftypheic", "image/heic"],
  ["\0\0\0\x18ftypcrx ", "image/x-canon-cr3"],
  ["\0\0\0\x14ftypqt  ", "video/quicktime"],
  ["\0\0\0\x18ftypisom", "video/mp4"],
  ["\0\0\0\fJXL \r\n\x87\n", "image/jxl"],
  ["II*\0\x10\0\0\0CR", "image/x-canon-cr2"],
  ["FUJIFILMCCD-RAW", "image/x-fujifilm-raf"],
);

interface Entry {
  readonly tag: number;
  readonly value: number;
}

/** A TIFF with one directory, and the maker of the camera behind it. */
function tiff(isLittle: boolean, others: readonly Entry[], make: string) {
  const name = bytesOf(`${make}\0`);
  const count = others.length + 1;
  const end = 10 + count * 12;
  const view = new DataView(new ArrayBuffer(end + name.length));
  const file = new Uint8Array(view.buffer);
  file.set(bytesOf(isLittle ? "II*\0" : "MM\0*"));
  view.setUint32(4, 8, isLittle);
  view.setUint16(8, count, isLittle);
  [...others, { tag: 271, value: end }].forEach(({ tag, value }, index) => {
    view.setUint16(10 + index * 12, tag, isLittle);
    view.setUint32(18 + index * 12, value, isLittle);
  });
  file.set(name, end);
  return view;
}

const other = fc.record({
  tag: fc.integer({ min: 272, max: 40000 }),
  value: fc.nat(),
});

describe("the type of a file by its first bytes", () => {
  it("goes by how it begins, whatever follows", async () => {
    await fc.assert(
      fc.asyncProperty(known, rest, async ([start, type], after) => {
        const file = new Blob([joined(bytesOf(start), after)]);
        expect(await Effect.runPromise(typeByFirstBytes(file))).toBe(type);
      }),
    );
  });

  it("tells the cameras apart that write a TIFF", async () => {
    const maker = fc.constantFrom<readonly [string, string]>(
      ["SONY", "image/x-sony-arw"],
      ["NIKON CORPORATION", "image/x-nikon-nef"],
      ["Another maker", "image/tiff"],
    );
    await fc.assert(
      fc.property(
        ...[fc.boolean(), fc.array(other, { maxLength: 8 }), maker],
        fc.boolean(),
        (isLittle, others, [make, type], isDng) => {
          const dng = isDng ? [{ tag: 50706, value: 1 }] : [];
          expect(typeOfBytes(tiff(isLittle, [...others, ...dng], make))).toBe(
            isDng ? "image/x-adobe-dng" : type,
          );
        },
      ),
    );
  });

  it("reads no further than the file goes, and guesses nothing", async () => {
    const start = fc.constantFrom("", "II*\0", "MM\0*", "RIFF", "\0\0\0\bftyp");
    await fc.assert(
      fc.property(start, rest, (beginning, after) => {
        const file = joined(bytesOf(beginning), after);
        expect(typeOfBytes(new DataView(file.buffer)) ?? "image/").toMatch(
          /^(?:image|video)\//,
        );
      }),
    );
    await fc.assert(
      fc.property(fc.stringMatching(/^[a-z ]*$/), (words) => {
        expect(typeOfBytes(new DataView(bytesOf(words).buffer))).toBe(
          undefined,
        );
      }),
    );
  });
});
