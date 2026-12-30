import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Spot from "./spot";

const word = fc.stringMatching(/^[a-z][a-z\d-]{0,11}$/);
const base = fc
  .array(word, { minLength: 1, maxLength: 2 })
  .map((words) => `/${words.join("/")}`);
const spot = fc.oneof(
  fc.constant(Spot.first),
  fc.record(
    {
      path: fc.array(word, { maxLength: 3 }).map((words) => words.join("/")),
      part: word,
    },
    { requiredKeys: ["path"] },
  ),
);
const site = "https://app.test";

describe("fromAddress", () => {
  it("finds every spot again from its address", async () => {
    await fc.assert(
      fc.property(base, spot, (at, one) => {
        expect(
          Spot.fromAddress(at, new URL(Spot.toAddress(at, one), site)),
        ).toEqual(Option.some(one));
      }),
    );
  });

  it("does not take a page beside the guide for one in it", async () => {
    await fc.assert(
      fc.property(base, word, spot, (at, more, one) => {
        const beside = Spot.toAddress(`${at}${more}`, one);
        expect(Spot.fromAddress(at, new URL(beside, site))).toEqual(
          Option.none(),
        );
      }),
    );
  });
});
