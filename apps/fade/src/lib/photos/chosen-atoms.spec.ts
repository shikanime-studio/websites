import type { Place } from "../projects/place";
import type { PickAction } from "./chosen-atoms";
import { Effect } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { chosenAtom, openPlaceAtom } from "../ui-atoms";
import {
  chooseAtom,
  chosenFilesAtom,
  howToPick,
  howToVisit,
  isChoosingAtom,
  pickAtom,
  pressInLibrary,
  rangeOf,
  tickedFilesAtom,
} from "./chosen-atoms";
import {
  galleryActionAtom,
  galleryFilesAtom,
  galleryViewAtom,
  selectedItemAtom,
} from "./gallery-atoms";

const Count = 6;

/** A place of photos that nothing ever reads. */
const place = (name: string): Place =>
  ({
    ...{ name, kept: "browser", isOwn: true },
    vfs: {
      root: "",
      abilities: { isOffline: false },
      file: () => Effect.never,
      list: () =>
        Effect.succeed(
          Array.from({ length: Count }, (_, i) => ({
            ...{ kind: "file", id: `${i}`, name: `${i}.jpg` },
            ...{ size: 1, modifiedAt: 0 },
          })),
        ),
    },
  }) as unknown as Place;

async function open() {
  const registry = AtomRegistry.make();
  registry.mount(galleryViewAtom);
  registry.set(openPlaceAtom, place("shoot"));
  await expect.poll(() => registry.get(galleryFilesAtom).length).toBe(Count);
  registry.mount(chosenFilesAtom);
  registry.mount(selectedItemAtom);
  registry.set(galleryActionAtom, { _tag: "select", index: 0 });
  const names = () => registry.get(chosenFilesAtom).map(({ name }) => name);
  const shown = () => registry.get(selectedItemAtom)!.name;
  const pick = (index: number, more?: PickAction["more"]) =>
    registry.set(pickAtom, { index, more });
  return { registry, names, shown, pick };
}

const step = fc.oneof(
  fc.record({
    index: fc.nat(Count - 1),
    more: fc.constantFrom(undefined, "one", "all", "hold", "tick", "visit"),
  }),
  fc.constantFrom("next", "previous", "all", "none"),
);

describe("choosing photos", () => {
  it("always has the photo on screen among them, or is only that one", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 12 }), async (steps) => {
        const { registry, names, shown, pick } = await open();
        for (const now of steps) {
          if (typeof now === "object") pick(now.index, now.more);
          else if (now === "all" || now === "none") {
            registry.set(chooseAtom, now);
            expect(names()).toHaveLength(now === "all" ? Count : 0);
          } else {
            const before = names();
            registry.set(galleryActionAtom, { _tag: now });
            // The arrows go from one of them to the next.
            expect(names()).toEqual(before);
          }
          const chosen = names();
          expect(chosen).not.toHaveLength(1);
          if (chosen.length > 0) expect(chosen).toContain(shown());
        }
      }),
      { numRuns: 50 },
    );
  });

  it("starts where a finger stays, and then takes all up to the next", async () => {
    const { registry, names, shown, pick } = await open();
    pick(2, "hold");
    expect(registry.get(isChoosingAtom)).toBe(true);
    expect(shown()).toBe("2.jpg");
    pick(4, "hold");
    expect(names()).toEqual(["2.jpg", "3.jpg", "4.jpg"]);
    // A tap is now for one more or less, also for the one on screen.
    pick(0);
    pick(2);
    expect(names()).toEqual(["0.jpg", "3.jpg", "4.jpg"]);
    expect(shown()).toBe("3.jpg");
  });

  it("has just the photos that are ticked, in any order", async () => {
    const ticks = fc.array(fc.nat(Count - 1), { maxLength: 12 });
    await fc.assert(
      fc.asyncProperty(fc.nat(Count - 1), ticks, async (start, indexes) => {
        const { registry, names, shown, pick } = await open();
        pick(start);
        const ticked = new Set<string>();
        for (const index of indexes) {
          pick(index, "tick");
          const name = `${index}.jpg`;
          if (!ticked.delete(name)) ticked.add(name);
          expect(registry.get(isChoosingAtom)).toBe(ticked.size > 0);
          expect(names()).toEqual(ticked.size > 1 ? [...ticked].sort() : []);
          if (ticked.size > 0) expect(ticked).toContain(shown());
        }
      }),
      { numRuns: 50 },
    );
  });

  it("ends with the last photo, by its tick or by a press on it", async () => {
    const ways = fc.constantFrom("tick" as const, "one" as const, undefined);
    const ticks = fc.uniqueArray(fc.nat(Count - 1), { minLength: 1 });
    await fc.assert(
      fc.asyncProperty(ticks, ways, async (indexes, more) => {
        const { registry, names, pick } = await open();
        for (const index of indexes) pick(index, "tick");
        for (const index of indexes) {
          expect(registry.get(isChoosingAtom)).toBe(true);
          pick(index, more);
        }
        expect(registry.get(isChoosingAtom)).toBe(false);
        expect(names()).toEqual([]);
      }),
      { numRuns: 50 },
    );
  });

  it("goes to a ticked photo in the row, and takes in one that is not", async () => {
    const { names, shown, pick } = await open();
    for (const index of [1, 3]) pick(index, "tick");
    pick(1, "visit");
    expect(shown()).toBe("1.jpg");
    expect(names()).toEqual(["1.jpg", "3.jpg"]);
    pick(4, "visit");
    expect(names()).toEqual(["1.jpg", "3.jpg", "4.jpg"]);
  });

  it("shows one of them without leaving the others", async () => {
    const { names, shown, pick } = await open();
    pick(3, "all");
    pick(2);
    expect(shown()).toBe("2.jpg");
    expect(names()).toHaveLength(4);
    pick(5);
    expect(names()).toEqual([]);
  });

  it("does not go along to photos of the same name elsewhere", async () => {
    const { registry, pick } = await open();
    pick(3, "all");
    registry.set(openPlaceAtom, place("other"));
    expect(registry.get(chosenAtom).size).toBe(0);
  });
});

describe("a press on a photo beside the one on screen", () => {
  const noKeys = { ctrlKey: false, metaKey: false, shiftKey: false };

  it("goes to any that is chosen, and leaves all of them chosen", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.subarray(
          Array.from({ length: Count }, (_, i) => i),
          { minLength: 2 },
        ),
        fc.nat(),
        async (ticked, at) => {
          const { names, shown, pick } = await open();
          for (const index of ticked) pick(index, "tick");
          const chosen = names();
          const pressed = ticked[at % ticked.length]!;
          pick(pressed, howToVisit(noKeys).more);
          expect(shown()).toBe(`${pressed}.jpg`);
          expect(names()).toEqual(chosen);
        },
      ),
    );
  });

  it("chooses with a key held, as anywhere else", async () => {
    await fc.assert(
      fc.property(
        fc.record({
          ctrlKey: fc.boolean(),
          metaKey: fc.boolean(),
          shiftKey: fc.boolean(),
        }),
        (keys) => {
          const { more } = howToPick(keys);
          expect(howToVisit(keys).more).toBe(more ?? "visit");
        },
      ),
    );
  });
});

describe("rangeOf", () => {
  it("has both ends and all between, from either side", async () => {
    const list = Array.from({ length: 9 }, (_, i) => i);
    await fc.assert(
      fc.property(fc.nat(8), fc.nat(8), (from, to) => {
        const range = rangeOf(list, from, to);
        expect(range).toEqual(rangeOf(list, to, from));
        expect(range).toHaveLength(Math.abs(from - to) + 1);
        expect(range).toEqual(expect.arrayContaining([from, to]));
      }),
    );
  });
});

describe("a press on a photo of the Library", () => {
  const more = fc.constantFrom("one" as const, "all" as const, undefined);

  it("opens it only without a key, and while none is ticked", async () => {
    await fc.assert(
      fc.property(more, fc.boolean(), (more, isChoosing) => {
        const opens = pressInLibrary({ more, isChoosing }) === "open";
        expect(opens).toBe(more === undefined && !isChoosing);
      }),
    );
  });

  it("ticks what is pressed, and shows how many there are", async () => {
    const presses = fc.uniqueArray(fc.nat(Count - 1), { minLength: 1 });
    await fc.assert(
      fc.asyncProperty(presses, async (indexes) => {
        const { registry, pick } = await open();
        registry.mount(tickedFilesAtom);
        const ticked = () =>
          registry
            .get(tickedFilesAtom)
            .map(({ name }) => name)
            .sort();
        expect(ticked()).toEqual([]);
        for (const [at, index] of indexes.entries()) {
          const press = pressInLibrary({
            more: at === 0 ? "one" : undefined,
            isChoosing: registry.get(isChoosingAtom),
          });
          expect(press).toBe("tick");
          pick(index, "tick");
          expect(ticked()).toEqual(
            indexes
              .slice(0, at + 1)
              .map((one) => `${one}.jpg`)
              .sort(),
          );
        }
      }),
      { numRuns: 50 },
    );
  });
});
