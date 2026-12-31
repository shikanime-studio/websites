import * as fc from "fast-check";
import { expect, it } from "vitest";
import { findInside } from "./inside";

const wrap = (inside: unknown, keys: readonly string[]) =>
  keys.reduce<unknown>((held, key) => ({ [key]: held }), inside);

const isWanted = (wanted: object) => (error: unknown) =>
  error === wanted ? "found" : null;

it("finds an error in what it was wrapped in, and nothing that is not there", async () => {
  await fc.assert(
    fc.property(
      fc.array(fc.constantFrom("cause", "reason", "defect"), { maxLength: 8 }),
      fc.anything(),
      (keys, other) => {
        const wanted = {};
        expect(findInside(wrap(wanted, keys), isWanted(wanted))).toBe("found");
        expect(findInside(wrap(other, keys), isWanted(wanted))).toBeNull();
      },
    ),
  );
});
