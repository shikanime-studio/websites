import type { Part } from "./grid";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  axisOf,
  complete,
  fold,
  fromDocks,
  frontOf,
  mend,
  only,
  panelsIn,
  PartSchema,
  put,
  resize,
  reveal,
  spaceOf,
  spacesIn,
  take,
} from "./grid";
import { axes, grids, ids, panelLists, spots } from "./grid.arbitrary";
import { startsWithin } from "./panels";

const whole = grids.map(mend);
const idLists = fc.uniqueArray(ids);

const photosIn = (part: Part): number => {
  if (part._tag === "line")
    return part.parts.reduce((sum, one) => sum + photosIn(one), 0);
  return part._tag === "photo" ? 1 : 0;
};

/** What always holds of a grid, whatever is done to it. */
function expectWhole(grid: Part) {
  expect(photosIn(grid)).toBe(1);
  const placed = panelsIn(grid);
  expect(new Set(placed).size).toBe(placed.length);
  for (const { panels } of spacesIn(grid)) expect(panels).not.toEqual([]);
  const expectLines = (part: Part) => {
    if (part._tag !== "line") return;
    expect(part.parts.length).toBeGreaterThan(1);
    for (const one of part.parts) {
      if (one._tag === "line") expect(one.axis).not.toBe(part.axis);
      expectLines(one);
    }
  };
  expectLines(grid);
}
const sorted = (list: readonly string[]) => [...list].sort();

/** From left to right or from top to bottom, where one is to another. */
function orderOf(grid: Part, a: string, b: string | null) {
  if (grid._tag !== "line") return null;
  const has = (part: Part, id: string | null) =>
    id === null ? photosIn(part) > 0 : panelsIn(part).includes(id);
  const atA = grid.parts.findIndex((part) => has(part, a));
  const atB = grid.parts.findIndex((part) => has(part, b));
  const both = grid.parts[atA];
  if (both && atA === atB) return orderOf(both, a, b);
  return { axis: grid.axis, isBefore: atA < atB };
}

describe("mend", () => {
  it("makes any stored grid whole, and leaves out no panel", async () => {
    await fc.assert(
      fc.property(grids, (stored) => {
        const grid = mend(stored);
        expectWhole(grid);
        expect(sorted(panelsIn(grid))).toEqual(
          sorted([...new Set(panelsIn(stored))]),
        );
      }),
    );
  });

  it("changes nothing in a grid that is whole", async () => {
    await fc.assert(
      fc.property(whole, (grid) => {
        expect(mend(grid)).toEqual(grid);
      }),
    );
  });

  it("reads back what it stored", async () => {
    const Stored = Schema.fromJsonString(PartSchema);
    await fc.assert(
      fc.property(whole, (grid) => {
        const text = Schema.encodeSync(Stored)(grid);
        expect(Schema.decodeUnknownSync(Stored)(text)).toEqual(grid);
      }),
    );
  });
});

describe("put", () => {
  it("moves one panel, and keeps all others and their order", async () => {
    await fc.assert(
      fc.property(whole, ids, spots, (grid, id, spot) => {
        const after = put(grid, id, spot);
        expectWhole(after);
        const others = (part: Part) =>
          panelsIn(part).filter((one) => one !== id);
        expect(others(after)).toEqual(others(grid));
      }),
    );
  });

  it("puts it where it was asked to", async () => {
    await fc.assert(
      fc.property(whole, ids, spots, (grid, id, spot) => {
        const after = put(grid, id, spot);
        const isLost =
          spot._tag !== "along" &&
          spot.panel !== null &&
          (spot.panel === id
            ? spot._tag === "with" ||
              (spaceOf(grid, id)?.panels.length ?? 1) === 1
            : !spaceOf(grid, spot.panel));
        if (isLost) {
          expect(after).toBe(grid);
          return;
        }
        const space = spaceOf(after, id);
        expect(space?.isFolded).toBe(false);
        expect(space && frontOf(space)).toBe(id);
        if (spot._tag === "with") {
          expect(space?.panels).toContain(spot.panel);
          return;
        }
        expect(space?.panels).toEqual([id]);
        const isBefore = spot.side === "left" || spot.side === "top";
        const near =
          spot._tag === "along"
            ? [null, ...panelsIn(after).filter((one) => one !== id)]
            : [
                spot.panel === id
                  ? (spaceOf(grid, id)?.panels.find((one) => one !== id) ?? "")
                  : spot.panel,
              ];
        for (const other of near) {
          expect(orderOf(after, id, other)).toEqual({
            ...{ axis: axisOf(spot.side), isBefore },
          });
        }
      }),
    );
  });

  it("is undone for a new panel by taking it out", async () => {
    await fc.assert(
      fc.property(whole, ids, spots, (all, id, spot) => {
        const grid = take(all, id);
        const back = take(put(grid, id, spot), id);
        expect(panelsIn(back)).toEqual(panelsIn(grid));
        expectWhole(back);
      }),
    );
  });
});

describe("only", () => {
  it("shows those that there are, where they are to each other", async () => {
    await fc.assert(
      fc.property(whole, idLists, (grid, seen) => {
        const shown = only(grid, new Set(seen));
        expectWhole(shown);
        expect(panelsIn(shown)).toEqual(
          panelsIn(grid).filter((id) => seen.includes(id)),
        );
        for (const id of panelsIn(shown)) {
          expect(orderOf(shown, id, null)).toEqual(orderOf(grid, id, null));
        }
      }),
    );
  });
});

describe("fold and reveal", () => {
  it("fold the spaces of these panels and no others", async () => {
    await fc.assert(
      fc.property(whole, idLists, fc.boolean(), (grid, some, isFolded) => {
        const after = fold(grid, some, isFolded);
        for (const [i, space] of spacesIn(after).entries()) {
          const isOne = space.panels.some((id) => some.includes(id));
          const before = spacesIn(grid)[i];
          expect(space).toEqual(isOne ? { ...before, isFolded } : before);
        }
      }),
    );
  });

  it("have one in front, whatever was", async () => {
    await fc.assert(
      fc.property(whole, ids, (grid, id) => {
        const space = spaceOf(reveal(grid, id), id);
        if (!spaceOf(grid, id)) expect(space).toBeUndefined();
        else {
          expect(space && frontOf(space)).toBe(id);
          expect(space?.isFolded).toBe(false);
        }
      }),
    );
  });
});

describe("resize", () => {
  it("gives a part that is seen its size, also with others hidden", async () => {
    const partsOf = (part: Part, axis: string): readonly Part[] =>
      part._tag === "line"
        ? [
            ...(part.axis === axis ? part.parts : []),
            ...part.parts.flatMap((one) => partsOf(one, axis)),
          ]
        : [];
    const length = fc.integer({ min: 1, max: 2000 });
    await fc.assert(
      fc.property(
        ...[whole, idLists, axes, fc.nat(9), length],
        (grid, seen, axis, pick, size) => {
          const shown = only(grid, new Set(seen));
          const parts = partsOf(shown, axis).filter((one) => !photosIn(one));
          const part = parts[pick % Math.max(1, parts.length)];
          fc.pre(part !== undefined);
          const all = panelsIn(part);
          const isSeen = (id: string) => seen.includes(id);
          const after = resize(grid, { ids: all, axis, size }, isSeen);
          const same = partsOf(only(after, new Set(seen)), axis).find(
            (one) => String(panelsIn(one)) === String(all),
          );
          expect(same).toHaveProperty("size", size);
        },
      ),
    );
  });
});

describe("complete", () => {
  it("has every panel, or the one that it is within, and moves none", async () => {
    await fc.assert(
      fc.property(whole, panelLists, (grid, panels) => {
        const all = complete(grid, panels);
        expectWhole(all);
        const there = panelsIn(grid);
        expect(panelsIn(all).filter((id) => there.includes(id))).toEqual(there);
        for (const panel of panels) {
          if (there.includes(panel.id)) continue;
          const isWithin = startsWithin(panel, panels);
          expect(panelsIn(all).includes(panel.id)).toBe(!isWithin);
        }
        expect(complete(all, [...panels].reverse())).toEqual(all);
      }),
    );
  });
});

describe("fromDocks", () => {
  it("keeps the panels of an earlier Fade at the sides they were", async () => {
    const docked = fc.uniqueArray(ids).chain((all) =>
      fc.tuple(fc.nat(all.length), fc.nat(all.length)).map(([a, b]) => {
        const [one, two] = [Math.min(a, b), Math.max(a, b)];
        return {
          left: all.slice(0, one),
          bottom: all.slice(one, two),
          right: all.slice(two),
        };
      }),
    );
    await fc.assert(
      fc.property(docked, (docks) => {
        const grid = fromDocks(docks);
        expectWhole(grid);
        expect(panelsIn(grid)).toEqual([
          ...docks.left,
          ...docks.bottom,
          ...docks.right,
        ]);
        const sideOf = (id: string) => orderOf(grid, id, null);
        for (const id of docks.left)
          expect(sideOf(id)).toEqual({ axis: "row", isBefore: true });
        for (const id of docks.right)
          expect(sideOf(id)).toEqual({ axis: "row", isBefore: false });
        for (const id of docks.bottom)
          expect(sideOf(id)).toEqual({ axis: "column", isBefore: false });
      }),
    );
  });
});
