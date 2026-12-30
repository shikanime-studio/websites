import type { Part } from "./grid";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  axisOf,
  complete,
  fold,
  fromDocks,
  fromStored,
  frontOf,
  holdsPreview,
  mend,
  only,
  panelsIn,
  PartSchema,
  previewPart,
  put,
  resize,
  reveal,
  spaceOf,
  spacesIn,
  succeed,
  take,
} from "./grid";
import {
  axes,
  earlierIds,
  grids,
  ids,
  panelLists,
  spots,
} from "./grid.arbitrary";
import { heirsOf, PreviewId, startsAsTab, startsWithin } from "./panels";

const whole = grids.map((stored) => mend(fromStored(stored)));
const idLists = fc.uniqueArray(ids);

/** What always holds of a grid, whatever is done to it. */
function expectWhole(grid: Part) {
  const placed = panelsIn(grid);
  expect(placed).toContain(PreviewId);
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
function orderOf(grid: Part, a: string, b: string) {
  if (grid._tag !== "line") return null;
  const has = (part: Part, id: string) => panelsIn(part).includes(id);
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
        const now = fromStored(stored);
        const grid = mend(now);
        expectWhole(grid);
        expect(sorted(panelsIn(grid))).toEqual(
          sorted([...new Set([...panelsIn(now), PreviewId])]),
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

  it("has the preview where an earlier Fade had the photo", async () => {
    await fc.assert(
      fc.property(grids, (stored) => {
        const text = JSON.stringify(stored);
        const now = JSON.stringify(fromStored(stored));
        const preview = JSON.stringify(previewPart);
        expect(now).toBe(text.replaceAll('{"_tag":"photo"}', preview));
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
  const some = fc.uniqueArray(ids, { minLength: 1 });

  it("moves these panels, and keeps all others and their order", async () => {
    await fc.assert(
      fc.property(whole, some, spots, (grid, moved, spot) => {
        const after = put(grid, moved, spot);
        expectWhole(after);
        const others = (part: Part) =>
          panelsIn(part).filter((one) => !moved.includes(one));
        expect(others(after)).toEqual(others(grid));
      }),
    );
  });

  it("puts them where it was asked to, in their order", async () => {
    await fc.assert(
      fc.property(whole, some, spots, (grid, moved, spot) => {
        const after = put(grid, moved, spot);
        const beside = spaceOf(grid, moved[0]!)?.panels.find(
          (one) => !moved.includes(one),
        );
        const isOwn = spot._tag !== "along" && moved.includes(spot.panel);
        const isLost =
          panelsIn(grid).every((one) => moved.includes(one)) ||
          (spot._tag !== "along" &&
            (isOwn
              ? spot._tag === "with" || beside === undefined
              : !spaceOf(grid, spot.panel)));
        if (isLost) {
          expect(after).toBe(grid);
          return;
        }
        const space = spaceOf(after, moved[0]!);
        expect(space?.isFolded).toBe(false);
        expect(moved).toContain(space && frontOf(space));
        const tabs = space?.panels ?? [];
        if (spot._tag === "with") {
          const at = tabs.indexOf(moved[0]!);
          expect(tabs.slice(at, at + moved.length)).toEqual(moved);
          const next = {
            before: tabs[at + moved.length],
            after: tabs[at - 1],
          };
          if (spot.at) expect(next[spot.at]).toBe(spot.panel);
          else expect(tabs.slice(-moved.length)).toEqual(moved);
          expect(tabs).toContain(spot.panel);
          return;
        }
        expect(tabs).toEqual(moved);
        const isBefore = spot.side === "left" || spot.side === "top";
        const near =
          spot._tag === "along"
            ? panelsIn(after).filter((one) => !moved.includes(one))
            : [isOwn ? (beside ?? "") : spot.panel];
        for (const other of near) {
          expect(orderOf(after, moved[0]!, other)).toEqual({
            ...{ axis: axisOf(spot.side), isBefore },
          });
        }
      }),
    );
  });

  it("keeps the one in front of a space that moves as a whole", async () => {
    await fc.assert(
      fc.property(whole, fc.nat(), spots, (grid, pick, spot) => {
        const spaces = spacesIn(grid);
        const space = spaces[pick % Math.max(1, spaces.length)];
        fc.pre(space !== undefined);
        const after = spaceOf(put(grid, space.panels, spot), space.panels[0]!);
        expect(after && frontOf(after)).toBe(frontOf(space));
      }),
    );
  });

  it("is undone for new panels by taking them out", async () => {
    await fc.assert(
      fc.property(whole, some, spots, (all, moved, spot) => {
        const added = moved.filter((id) => id !== PreviewId);
        const grid = take(all, added);
        const back = take(put(grid, added, spot), added);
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
          panelsIn(grid).filter((id) => id === PreviewId || seen.includes(id)),
        );
        for (const id of panelsIn(shown)) {
          expect(orderOf(shown, id, PreviewId)).toEqual(
            orderOf(grid, id, PreviewId),
          );
        }
      }),
    );
  });
});

describe("fold and reveal", () => {
  it("fold the spaces of these panels and no others, but the preview", async () => {
    await fc.assert(
      fc.property(whole, idLists, fc.boolean(), (grid, some, isFolded) => {
        const after = fold(grid, some, isFolded);
        for (const [i, space] of spacesIn(after).entries()) {
          const isOne =
            space.panels.some((id) => some.includes(id)) &&
            !holdsPreview(space);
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
          const parts = partsOf(shown, axis).filter(
            (one) => !holdsPreview(one),
          );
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

describe("complete, for tabs", () => {
  it("has a new one behind the panel that it starts as a tab of", async () => {
    await fc.assert(
      fc.property(whole, panelLists, (grid, panels) => {
        const all = complete(grid, panels);
        const there = panelsIn(grid);
        for (const panel of panels) {
          if (there.includes(panel.id) || startsWithin(panel, panels)) continue;
          const space = spaceOf(all, panel.id);
          if (startsAsTab(panel, panels)) {
            expect(space?.panels).toContain(panel.tabOf);
            expect(space && frontOf(space)).not.toBe(panel.id);
          }
        }
        // What was in front still is.
        for (const space of spacesIn(grid)) {
          const now = spaceOf(all, space.panels[0]!);
          expect(now && frontOf(now)).toBe(frontOf(space));
        }
      }),
    );
  });
});

describe("succeed", () => {
  it("has the parts of a panel where that was, and moves no other", async () => {
    await fc.assert(
      fc.property(whole, panelLists, earlierIds, (grid, panels, old) => {
        const known = panels.map(({ id }) => id);
        const heirs = heirsOf(old, panels);
        fc.pre(heirs[0] !== old);
        // It has always been there, and never was a part of another.
        fc.pre(!heirs.includes(PreviewId));
        const others = take(grid, known);
        const spot = { _tag: "along", side: "right" } as const;
        const stored = put(others, [old], spot);
        const after = succeed(stored, panels);
        expectWhole(after);
        expect(spaceOf(after, heirs[0]!)?.panels).toEqual(heirs);
        expect(take(after, heirs)).toEqual(take(stored, [old]));
        // Once is enough.
        expect(succeed(after, panels)).toEqual(after);
      }),
    );
  });

  it("changes nothing for panels that there are", async () => {
    await fc.assert(
      fc.property(whole, panelLists, (grid, panels) => {
        const known = new Set(panels.map(({ id }) => id));
        const mine = only(grid, known);
        expect(succeed(mine, panels)).toEqual(mine);
      }),
    );
  });
});

describe("fromDocks", () => {
  it("keeps the panels of an earlier Fade at the sides they were", async () => {
    const docked = idLists
      .map((all) => all.filter((id) => id !== PreviewId))
      .chain((all) =>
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
          PreviewId,
          ...docks.bottom,
          ...docks.right,
        ]);
        const sideOf = (id: string) => orderOf(grid, id, PreviewId);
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
