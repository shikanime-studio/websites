import type { Place } from "../projects/place";
import type { StarsWanted } from "./filter";
import { Effect } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  chooseAtom,
  chooseFilesAtom,
  chooseOthersAtom,
  chosenFilesAtom,
  pickAtom,
} from "../photos/chosen-atoms";
import {
  galleryFilesAtom,
  galleryViewAtom,
  selectedItemAtom,
} from "../photos/gallery-atoms";
import { rateAtom } from "../ratings/rate-atoms";
import { Flags, StarCounts } from "../ratings/ratings";
import { ratingAtom } from "../ratings/ratings-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { NoFilter, withView } from "./filter";
import {
  filterAtom,
  orderAtom,
  shownFilesAtom,
  viewCountsAtom,
} from "./shown-atoms";

const Count = 6;
let places = 0;

/** A place of photos that nothing ever reads, and that nobody rated yet. */
const newPlace = (): Place => {
  const id = `${places++}`;
  return {
    ...{ name: "shoot", kept: "browser", isOwn: true },
    keyOf: (photo: string) => `${id}/${photo}`,
    vfs: {
      root: "",
      abilities: { isOffline: false },
      file: () => Effect.never,
      list: () =>
        Effect.succeed(
          Array.from({ length: Count }, (_, i) => ({
            ...{ kind: "file", id: `${i}`, name: `${i}.jpg` },
            ...{ size: 1, modifiedAt: Count - i },
          })),
        ),
    },
  } as unknown as Place;
};

async function open() {
  const registry = AtomRegistry.make();
  registry.mount(galleryViewAtom);
  registry.set(openPlaceAtom, newPlace());
  await expect.poll(() => registry.get(galleryFilesAtom).length).toBe(Count);
  registry.mount(chosenFilesAtom);
  registry.mount(selectedItemAtom);
  registry.mount(shownFilesAtom);
  registry.set(orderAtom, { by: "name", direction: "usual" });
  registry.set(pickAtom, { index: 0 });
  const names = () => registry.get(shownFilesAtom).map(({ name }) => name);
  const chosen = () => registry.get(chosenFilesAtom).map(({ name }) => name);
  const shown = () => registry.get(selectedItemAtom)?.name;
  return { registry, names, chosen, shown };
}

const wanted = fc.record({
  stars: fc.constantFrom<StarsWanted>("any", "none", 1, 3, 5),
  traits: fc.subarray([...Flags]).map((flags) => new Set(flags)),
});
const step = fc.oneof(
  wanted.map((filter) => ({ _tag: "filter" as const, filter })),
  fc
    .record(
      {
        stars: fc.constantFrom(...StarCounts),
        flag: fc.constantFrom(...Flags),
      },
      { requiredKeys: [] },
    )
    .map((change) => ({ _tag: "rate" as const, change })),
  fc
    .record({
      index: fc.nat(Count - 1),
      more: fc.constantFrom(undefined, "one", "all"),
    })
    .map((pick) => ({ _tag: "pick" as const, pick })),
  fc.constantFrom(
    { _tag: "others" as const },
    { _tag: "all" as const },
    { _tag: "none" as const },
  ),
  fc
    .record({
      by: fc.constantFrom("name", "date", "stars"),
      direction: fc.constantFrom("usual", "reversed"),
    })
    .map((order) => ({ _tag: "order" as const, order })),
);

describe("photos behind a filter", () => {
  it("are never chosen, on screen or rated without being seen", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 14 }), async (steps) => {
        const { registry, names, chosen, shown } = await open();
        const ratings = () =>
          new Map(
            registry
              .get(galleryFilesAtom)
              .map(({ key, name }) => [name, registry.get(ratingAtom(key))]),
          );
        for (const now of steps) {
          const seen = new Set(names());
          const before = ratings();
          switch (now._tag) {
            case "filter":
              registry.set(filterAtom, { ...NoFilter, ...now.filter });
              break;
            case "rate":
              registry.set(rateAtom, now.change);
              break;
            case "pick":
              registry.set(pickAtom, now.pick);
              break;
            case "order":
              registry.set(orderAtom, now.order);
              break;
            case "others":
              registry.set(chooseOthersAtom, undefined);
              break;
            default:
              registry.set(chooseAtom, now._tag);
          }
          const left = names();
          expect(left).toEqual(expect.arrayContaining(chosen()));
          if (left.length === 0) expect(shown()).toBeUndefined();
          else expect(left).toContain(shown());
          for (const [name, rating] of ratings()) {
            if (!seen.has(name)) expect(rating).toEqual(before.get(name));
          }
        }
      }),
      { numRuns: 60 },
    );
  });

  it("are counted for each view as they are then shown", async () => {
    const flags = fc.array(fc.constantFrom(...Flags), {
      minLength: Count,
      maxLength: Count,
    });
    await fc.assert(
      fc.asyncProperty(flags, wanted, async (flags, filter) => {
        const { registry, names } = await open();
        for (const [index, flag] of flags.entries()) {
          registry.set(pickAtom, { index });
          registry.set(rateAtom, { flag });
        }
        registry.set(filterAtom, { ...NoFilter, ...filter });
        for (const { view, count } of registry.get(viewCountsAtom)) {
          registry.set(filterAtom, withView(registry.get(filterAtom), view));
          expect(names()).toHaveLength(count);
        }
      }),
      { numRuns: 30 },
    );
  });

  it("give way to the next, so that one key goes through a shoot", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("picked", "rejected"), {
          minLength: Count,
          maxLength: Count,
        }),
        async (flags) => {
          const { registry, names, shown } = await open();
          registry.set(filterAtom, {
            ...NoFilter,
            traits: new Set(["unmarked"] as const),
          });
          for (const [index, flag] of flags.entries()) {
            expect(shown()).toBe(`${index}.jpg`);
            registry.set(rateAtom, { flag });
          }
          expect(names()).toEqual([]);
          for (const flag of ["picked", "rejected"] as const) {
            registry.set(filterAtom, { ...NoFilter, traits: new Set([flag]) });
            expect(names()).toEqual(
              flags.flatMap((one, i) => (one === flag ? [`${i}.jpg`] : [])),
            );
          }
        },
      ),
      { numRuns: 20 },
    );
  });

  it("come back when all of some photos are chosen", async () => {
    const { registry, names, chosen } = await open();
    const files = registry.get(galleryFilesAtom);
    registry.set(rateAtom, { stars: 2 });
    registry.set(filterAtom, { ...NoFilter, stars: 1 });
    expect(names()).toEqual(["0.jpg"]);
    registry.set(chooseFilesAtom, files.slice(1, 3));
    expect(names()).toHaveLength(Count);
    expect(chosen()).toEqual(["1.jpg", "2.jpg"]);
  });

  it("are not hidden in the next place", async () => {
    const { registry, names } = await open();
    registry.set(filterAtom, { ...NoFilter, stars: 1 });
    expect(names()).toEqual([]);
    registry.set(openPlaceAtom, newPlace());
    await expect.poll(names).toHaveLength(Count);
  });

  it("are the oldest first by date", async () => {
    const { registry, names } = await open();
    const listed = names();
    registry.set(orderAtom, { by: "date", direction: "usual" });
    expect(names()).toEqual([...listed].reverse());
    registry.set(orderAtom, { by: "date", direction: "reversed" });
    expect(names()).toEqual(listed);
  });
});
