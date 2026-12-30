import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readEach } from "./read-each";

const read = readEach(Schema.Struct({ name: Schema.String }));

const item = fc.record({ name: fc.string() });
const junk = fc.oneof(
  fc.integer(),
  fc.string(),
  fc.constant(null),
  fc.record({ name: fc.integer() }),
);

describe("a list from outside", () => {
  it("keeps the items that are right, in order, and only those", async () => {
    await fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            item.map((value) => ({ value, isRight: true })),
            junk.map((value) => ({ value, isRight: false })),
          ),
        ),
        (entries) => {
          const list = entries.map(({ value }) => value);
          const right = entries
            .filter(({ isRight }) => isRight)
            .map(({ value }) => value);
          expect(read(list)).toEqual(right);
          expect(read(JSON.stringify(list))).toEqual(right);
        },
      ),
    );
  });

  it("has no items when it is no list", async () => {
    await fc.assert(
      fc.property(
        fc.anything().filter((value) => !Array.isArray(value)),
        (value) => {
          fc.pre(typeof value !== "string");
          expect(read(value)).toEqual([]);
          expect(read(`${String(typeof value)}[`)).toEqual([]);
        },
      ),
    );
  });
});
