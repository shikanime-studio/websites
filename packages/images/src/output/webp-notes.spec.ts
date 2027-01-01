import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plainWebp } from "../testings/webp";
import { withWebpNotes } from "./webp-notes";

const bytes = fc.uint8Array({ minLength: 1, maxLength: 60 });
const size = fc.integer({ min: 1, max: 2 ** 14 });
const picture = fc.record({
  ...{ width: size, height: size, hasOpacity: fc.boolean() },
});

/** The chunks of a file by their names, as the standard has them. */
function chunksOf(file: Uint8Array) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const text = (at: number) =>
    new TextDecoder("latin1").decode(file.subarray(at, at + 4));
  expect([text(0), text(8)]).toEqual(["RIFF", "WEBP"]);
  expect(view.getUint32(4, true)).toBe(file.length - 8);
  const chunks = new Map<string, number[]>();
  let at = 12;
  while (at < file.length) {
    const length = view.getUint32(at + 4, true);
    chunks.set(text(at), [...file.subarray(at + 8, at + 8 + length)]);
    at += 8 + length + (length % 2);
  }
  expect(at).toBe(file.length);
  return chunks;
}

describe("withWebpNotes", () => {
  it("adds notes behind the picture", async () => {
    await fc.assert(
      fc.property(
        ...[bytes, picture, fc.option(bytes)],
        fc.option(bytes, { nil: undefined }),
        (data, it, exif, packet) => {
          const file = withWebpNotes(plainWebp(data), it, { exif, packet });
          const chunks = chunksOf(file);
          expect([...chunks.keys()]).toEqual([
            ...["VP8X", "VP8 "],
            ...(exif ? ["EXIF"] : []),
            ...(packet ? ["XMP "] : []),
          ]);
          expect(chunks.get("VP8 ")).toEqual([...data]);
          if (exif) expect(chunks.get("EXIF")).toEqual([...exif]);
          if (packet) expect(chunks.get("XMP ")).toEqual([...packet]);
          const about = chunks.get("VP8X")!;
          expect(about[0]).toBe(
            (it.hasOpacity ? 16 : 0) + (exif ? 8 : 0) + (packet ? 4 : 0),
          );
          const number = (from: number) =>
            about[from]! + about[from + 1]! * 256 + about[from + 2]! * 65536;
          expect([number(4) + 1, number(7) + 1]).toEqual([it.width, it.height]);
        },
      ),
    );
  });

  it("refuses what is no WebP", async () => {
    const none = { exif: null };
    await fc.assert(
      fc.property(bytes, picture, (data, it) => {
        expect(() => withWebpNotes(data, it, none)).toThrow(RangeError);
        const cut = plainWebp(data).subarray(0, -1);
        if (data.length % 2 === 0) {
          expect(() => withWebpNotes(cut, it, none)).toThrow(RangeError);
        }
      }),
    );
  });
});
