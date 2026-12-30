import type { Filter, Filtered, StarsWanted, Trait } from "./filter";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { StarCounts } from "../ratings/ratings";
import {
  countAsked,
  countBesides,
  FacetNames,
  Facets,
  isShown,
  NoFilter,
  Undone,
  viewOf,
  Views,
  withTrait,
  withUndone,
  withView,
} from "./filter";

const allTraits: readonly Trait[] = FacetNames.flatMap((facet) => [
  ...Facets[facet],
]);
const traits = fc.subarray([...allTraits]).map((some) => new Set(some));
const photo: fc.Arbitrary<Filtered> = fc.record({
  name: fc.string(),
  stars: fc.constantFrom(...StarCounts),
  traits,
});
const filter: fc.Arbitrary<Filter> = fc.record({
  name: fc.string({ maxLength: 2 }),
  stars: fc.constantFrom<StarsWanted>("any", "none", 1, 2, 3, 4, 5),
  traits,
});

describe("a filter", () => {
  it("has traits that are each in one group only", () => {
    expect(new Set(allTraits).size).toBe(allTraits.length);
  });

  it("shows everything when it asks for nothing", async () => {
    expect(countAsked(NoFilter)).toBe(0);
    await fc.assert(
      fc.property(photo, filter, (one, any) => {
        expect(isShown(one, NoFilter)).toBe(true);
        if (countAsked(any) === 0) expect(isShown(one, any)).toBe(true);
      }),
    );
  });

  it("shows what fits its name, its stars and each of its groups", async () => {
    await fc.assert(
      fc.property(photo, filter, (one, wanted) => {
        const { name, stars } = wanted;
        const alone = [
          { ...NoFilter, name },
          { ...NoFilter, stars },
          ...FacetNames.map((facet) => ({
            ...NoFilter,
            traits: new Set(Facets[facet].filter((t) => wanted.traits.has(t))),
          })),
        ];
        expect(isShown(one, wanted)).toBe(
          alone.every((part) => isShown(one, part)),
        );
      }),
    );
  });

  it("shows more for one more trait of a group that it asks for", async () => {
    await fc.assert(
      fc.property(
        ...[photo, filter, fc.constantFrom(...FacetNames)],
        (one, wanted, facet) => {
          const [first, second] = Facets[facet];
          const some = { ...wanted, traits: new Set<Trait>([first]) };
          const more = withTrait(some, second);
          if (isShown(one, some)) expect(isShown(one, more)).toBe(true);
        },
      ),
    );
  });

  it("shows fewer for one more star", async () => {
    await fc.assert(
      fc.property(photo, fc.constantFrom(1, 2, 3, 4), (one, count) => {
        const next = count + 1;
        const more = StarCounts.find((stars) => stars === next)!;
        if (more === 0) return;
        if (isShown(one, { ...NoFilter, stars: more })) {
          expect(isShown(one, { ...NoFilter, stars: count })).toBe(true);
        }
      }),
    );
  });

  it("finds a name by any part of it, in capitals or not", async () => {
    await fc.assert(
      fc.property(fc.stringMatching(/^\w{1,12}$/), fc.nat(), (name, at) => {
        const part = name.slice(at % name.length).toUpperCase();
        const one = { name, stars: 0, traits: new Set<Trait>() } as const;
        expect(isShown(one, { ...NoFilter, name: part })).toBe(true);
      }),
    );
  });

  it("gives up a trait that is asked for twice", async () => {
    await fc.assert(
      fc.property(filter, fc.constantFrom(...allTraits), (wanted, trait) => {
        expect(withTrait(withTrait(wanted, trait), trait).traits).toEqual(
          wanted.traits,
        );
      }),
    );
  });

  it("is in the view it was put in, and keeps what else it asks for", async () => {
    await fc.assert(
      fc.property(filter, fc.constantFrom(...Views), (wanted, view) => {
        const seen = withView(wanted, view);
        expect(viewOf(seen)).toBe(view);
        expect({ ...seen, traits: null }).toEqual({ ...wanted, traits: null });
        for (const facet of ["found", "types"] as const) {
          for (const trait of Facets[facet]) {
            expect(seen.traits.has(trait)).toBe(wanted.traits.has(trait));
          }
        }
        expect(countBesides(seen)).toBe(countBesides(withView(wanted, "all")));
        expect(countBesides(withView(NoFilter, view))).toBe(0);
      }),
    );
  });

  it("asks for what is still to do in no view, until asked twice", async () => {
    await fc.assert(
      fc.property(filter, fc.constantFrom(...Undone), (wanted, undone) => {
        const started = withView(wanted, "all");
        const left = withUndone(started, undone);
        expect(viewOf(withUndone(wanted, undone))).toBe("all");
        expect(left.traits.has(undone)).toBe(true);
        expect(withUndone(left, undone)).toEqual(started);
      }),
    );
  });
});
