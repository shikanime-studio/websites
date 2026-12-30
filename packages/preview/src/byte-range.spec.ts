import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { partOf } from "./byte-range";

const size = fc.nat({ max: 60 });
const place = fc.nat({ max: 80 });

/** What the part holds, of a file whose bytes are their own offsets. */
function read(header: string | null, bytes: number[]) {
  const part = partOf(header, bytes.length);
  if (part === "none" || part === null) return part;
  return bytes.slice(part.offset, part.offset + part.length);
}

const file = (length: number) => Array.from({ length }, (_, index) => index);

describe("partOf", () => {
  it("is what lies between the two offsets, both included", async () => {
    await fc.assert(
      fc.property(size, place, place, (length, start, more) => {
        const bytes = file(length);
        const expected = bytes.slice(start, start + more + 1);
        const header = `bytes=${String(start)}-${String(start + more)}`;
        expect(read(header, bytes)).toEqual(
          expected.length ? expected : "none",
        );
      }),
    );
  });

  it("goes to the end, or counts from it", async () => {
    await fc.assert(
      fc.property(size, place, (length, count) => {
        const bytes = file(length);
        const rest = bytes.slice(count);
        const tail = count === 0 ? [] : bytes.slice(-count);
        expect(read(`bytes=${String(count)}-`, bytes)).toEqual(
          rest.length ? rest : "none",
        );
        expect(read(`bytes=-${String(count)}`, bytes)).toEqual(
          tail.length ? tail : "none",
        );
      }),
    );
  });

  it("is the whole file when the header makes no sense", async () => {
    for (const header of [null, "", "bytes=-", "bytes=3-1", "bytes=0-1,3-4"]) {
      expect(partOf(header, 10)).toBeNull();
    }
    await fc.assert(
      fc.property(fc.string(), (header) => {
        fc.pre(!header.startsWith("bytes="));
        expect(partOf(header, 10)).toBeNull();
      }),
    );
  });
});
