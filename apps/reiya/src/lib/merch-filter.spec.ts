import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { choicesOf, filterMerch, knownOnly } from "./merch-filter";

// Few of each, so that some are shared and others are not there.
const ids = ["a", "b", "c", "d"] as const;
const id = fc.constantFrom(...ids);
const thing = id.map((one) => ({ id: one, name: one.toUpperCase() }));

const card: fc.Arbitrary<Card> = fc
  .record({
    id: fc.uuid(),
    category: fc.option(thing, { nil: undefined }),
    series: fc.array(thing, { maxLength: 3 }),
    slugs: fc.uniqueArray(id, { maxLength: 3 }),
    status: fc.constantFrom("OPEN" as const, "CLOSED" as const),
  })
  .map(({ slugs, ...rest }) => ({
    ...rest,
    title: rest.id,
    href: `/items/${rest.id}`,
    images: [],
    artist: { name: "", avatar: { src: "", width: 0, height: 0 } },
    conventions: slugs.map((slug) => ({
      ...{ slug, name: slug.toUpperCase(), days: null, place: null },
    })),
  }));

const cards = fc.array(card, { maxLength: 12 });
const maybe = <A>(value: fc.Arbitrary<A>) =>
  fc.option(value, { nil: undefined });
const filters = fc.record({
  category: maybe(id),
  convention: maybe(id),
  series: maybe(id),
  stock: maybe(fc.constant("available" as const)),
});

it("shows all merch while nothing is looked for", async () => {
  await fc.assert(
    fc.property(cards, (all) => {
      expect(filterMerch(all, {})).toEqual(all);
    }),
  );
});

it("finds what every part of a filter finds alone, in the same order", async () => {
  await fc.assert(
    fc.property(cards, filters, (all, filter) => {
      const alone = Object.entries(filter).map(
        ([name, value]) => new Set(filterMerch(all, { [name]: value })),
      );
      expect(filterMerch(all, filter)).toEqual(
        all.filter((one) => alone.every((found) => found.has(one))),
      );
    }),
  );
});

it("offers only choices that find something, each once", async () => {
  await fc.assert(
    fc.property(cards, (all) => {
      const { conventions, series } = choicesOf(all);
      for (const { value } of conventions)
        expect(filterMerch(all, { convention: value })).not.toEqual([]);
      for (const { value } of series)
        expect(filterMerch(all, { series: value })).not.toEqual([]);
      for (const choices of [conventions, series])
        expect(new Set(choices.map(({ value }) => value)).size).toBe(
          choices.length,
        );
    }),
  );
});

it("does not look at what is gone, and keeps the rest", async () => {
  await fc.assert(
    fc.property(
      cards,
      filters,
      fc.uniqueArray(id),
      (all, filter, categories) => {
        const choices = choicesOf(all);
        const known = {
          categories: categories.map((one) => ({ id: one })),
          ...choices,
        };
        const kept = knownOnly(filter, known);
        expect(knownOnly(kept, known)).toEqual(kept);
        expect(kept.stock).toBe(filter.stock);
        expect(kept.category).toBe(
          categories.find((one) => one === filter.category),
        );
        expect(kept.convention).toBe(
          choices.conventions.find(({ value }) => value === filter.convention)
            ?.value,
        );
        expect(kept.series).toBe(
          choices.series.find(({ value }) => value === filter.series)?.value,
        );
      },
    ),
  );
});
