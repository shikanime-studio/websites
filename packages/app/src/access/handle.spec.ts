import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  handleLength,
  HandleSchema,
  NewHandleSchema,
  reservedHandles,
} from "./handle";

const read = Schema.decodeUnknownOption(HandleSchema);
const choose = Schema.decodeUnknownOption(NewHandleSchema);

const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);
const space = fc.stringMatching(/^[ \t\n]{0,3}$/);

describe("a handle", () => {
  it("is the same in capitals and with spaces around it", async () => {
    await fc.assert(
      fc.property(handle, space, space, (handle, before, after) => {
        const typed = `${before}${handle.toUpperCase()}${after}`;
        expect(read(typed)).toEqual(Option.some(handle));
      }),
    );
  });

  it("stands in an address as it is, whatever was typed", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), fc.anything()), (typed) => {
        const known = read(typed);
        if (Option.isNone(known)) return;
        const { value } = known;
        expect(encodeURIComponent(value)).toBe(value);
        expect(value.length).toBeGreaterThanOrEqual(handleLength.least);
        expect(value.length).toBeLessThanOrEqual(handleLength.most);
        // Read again, it stays what it is.
        expect(read(value)).toEqual(known);
      }),
    );
  });

  it("can be any that is not reserved", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(handle, fc.constantFrom(...reservedHandles)),
        (handle) => {
          expect(Option.isSome(choose(handle))).toBe(
            !reservedHandles.has(handle),
          );
          expect(Option.isSome(read(handle))).toBe(true);
        },
      ),
    );
  });
});
