import type { Analysis, Field } from "./analysis";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fieldWidth, validate } from "./analysis";

const kinds = ["u8", "u16", "u32", "i32", "ascii"] as const;

/** Offsets and lengths on both sides of what a file of `Size` bytes allows. */
const Size = 32;
const offset = fc.integer({ min: -4, max: Size + 4 });
const length = fc.integer({ min: 0, max: Size + 4 });

const analysis: fc.Arbitrary<Analysis> = fc
  .record({
    kind: fc.constantFrom(...kinds),
    offset,
    reserved: length,
    segment: fc.option(fc.constantFrom("s", "ghost"), { nil: undefined }),
    start: offset,
    length,
    lengthField: fc.option(fc.constantFrom("f", "ghost"), { nil: undefined }),
  })
  .map(({ start, length: size, lengthField, segment, ...rest }) => {
    const field: Field = {
      ...{ id: "f", endian: "be", ...rest },
      ...(segment && { segment }),
    };
    return {
      ...{ format: "raf", byteLength: Size, endian: "be" },
      fields: new Map([["f", field]]),
      segments: [
        { id: "s", start, length: size, ...(lengthField && { lengthField }) },
      ],
    };
  });

/** Is `[start, start + length)` inside `[from, from + size)`? */
const isWithin = (start: number, size: number, from: number, room: number) =>
  start >= from && start + size <= from + room;

describe("fieldWidth", () => {
  it("is what a DataView setter writes, and 0 for text", () => {
    expect(kinds.map(fieldWidth)).toEqual([1, 2, 4, 4, 0]);
  });
});

describe("validate", () => {
  it("accepts a descriptor exactly when every part of it lies in its place", async () => {
    await fc.assert(
      fc.property(analysis, (described) => {
        const field = described.fields.get("f")!;
        const segment = described.segments[0]!;
        const isSound =
          field.reserved >= fieldWidth(field.kind) &&
          isWithin(field.offset, field.reserved, 0, Size) &&
          isWithin(segment.start, segment.length, 0, Size) &&
          segment.lengthField !== "ghost" &&
          field.segment !== "ghost" &&
          (field.segment === undefined ||
            isWithin(
              field.offset,
              field.reserved,
              segment.start,
              segment.length,
            ));
        expect(validate(described).length === 0).toBe(isSound);
      }),
      { numRuns: 1000 },
    );
  });

  it("says which part is wrong", () => {
    const field: Field = {
      ...{ id: "f", kind: "u32", offset: 14, reserved: 4, endian: "be" },
      segment: "ghost",
    };
    expect(
      validate({
        ...{ format: "raf", byteLength: 16, endian: "be" },
        fields: new Map([["f", field]]),
        segments: [{ id: "s", start: 8, length: 16, lengthField: "missing" }],
      }),
    ).toEqual([
      "field f: unknown segment ghost",
      "field f: [14, 18) outside 16 bytes",
      "segment s: [8, 24) outside 16 bytes",
      "segment s: length field missing is not declared",
    ]);
  });
});
