import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Address from "./address";

const kinds = ["folder", "request"] as const;
const page = Schema.Struct({
  open: Address.orNothing(Address.text),
  new: Address.orNothing(Schema.Literals(kinds)),
});
const read = Schema.decodeUnknownSync(page);

const anything = fc.jsonValue();
const isWord = (value: unknown) =>
  ["string", "number", "boolean"].includes(typeof value) && value !== "";

describe("what an address says", async () => {
  it("opens the page whatever is written in it", async () => {
    await fc.assert(
      fc.property(
        fc.record({ open: anything, new: anything }, { requiredKeys: [] }),
        (search) => {
          const said = read(search);
          expect(said.open).toBe(
            isWord(search.open) ? String(search.open) : undefined,
          );
          expect(said.new).toBe(kinds.find((kind) => kind === search.new));
        },
      ),
    );
  });

  it("names what it refuses, so that the router drops it too", async () => {
    await fc.assert(
      fc.property(
        anything.filter((value) => !isWord(value)),
        (open) => {
          expect(Object.keys(read({ open }))).toEqual(["open"]);
        },
      ),
    );
  });

  it("is the same again once it was read", async () => {
    await fc.assert(
      fc.property(
        fc.record({
          open: fc.string({ minLength: 1 }),
          new: fc.constantFrom(...kinds),
        }),
        (search) => {
          expect(read(read(search))).toEqual(search);
        },
      ),
    );
  });
});
