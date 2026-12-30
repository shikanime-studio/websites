import type { Filter, StarsWanted } from "./filter";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FacetNames, Facets } from "./filter";
import { filterIn, filterText } from "./filter-text";

const filter: fc.Arbitrary<Filter> = fc.record({
  name: fc.string(),
  stars: fc.constantFrom<StarsWanted>("any", "none", 1, 2, 3, 4, 5),
  traits: fc
    .subarray(FacetNames.flatMap((facet) => [...Facets[facet]]))
    .map((traits) => new Set(traits)),
});

describe("a filter in the address", () => {
  it("comes back the same, but for the name", async () => {
    await fc.assert(
      fc.property(filter, (filter) => {
        expect(filterIn(filterText(filter))).toEqual({ ...filter, name: "" });
      }),
    );
  });

  it("needs nothing to be written another way", async () => {
    await fc.assert(
      fc.property(filter, (filter) => {
        const only = filterText(filter);
        expect(new URLSearchParams({ only }).toString()).toBe(`only=${only}`);
      }),
    );
  });

  it("is always one that can be written, whatever the address says", async () => {
    const words = fc
      .array(fc.oneof(fc.string(), fc.constantFrom("stars-3", "raw", "best")))
      .map((words) => words.join("."));
    await fc.assert(
      fc.property(fc.oneof(fc.string(), words), (text) => {
        const known = filterIn(text);
        expect(filterIn(filterText(known))).toEqual(known);
      }),
    );
  });
});
