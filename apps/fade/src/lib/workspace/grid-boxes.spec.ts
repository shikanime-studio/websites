import type { Space } from "./grid";
import type { Box, Measures, Placed } from "./grid-boxes";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  complete,
  fromStored,
  frontOf,
  holdsPreview,
  mend,
  only,
  panelsIn,
  put,
  spaceOf,
  spacesIn,
} from "./grid";
import {
  BarHeight,
  halfOf,
  inPageOrder,
  placeIn,
  StripWidth,
  targetAt,
  targetAtTab,
} from "./grid-boxes";
import { grids, ids, panelLists } from "./grid.arbitrary";
import { PreviewId } from "./panels";

/** Not smaller than a window with panels is. */
const areas: fc.Arbitrary<Box> = fc.record({
  ...{ left: fc.nat(50), top: fc.nat(50) },
  width: fc.integer({ min: 700, max: 4000 }),
  height: fc.integer({ min: 500, max: 3000 }),
});
/** A grid of the panels that there are, as it is on screen. */
const screens = fc
  .tuple(grids, panelLists, areas, fc.boolean())
  .map(([stored, panels, area, isFoldedAtFirst]) => {
    const seen = new Set(panels.map(({ id }) => id));
    const grid = only(complete(mend(fromStored(stored)), panels), seen);
    const measures: Measures = {
      panel: (id) => panels.find((one) => one.id === id),
      isFolded: ({ isFolded }) => isFolded ?? isFoldedAtFirst,
    };
    return { grid, area, measures, placed: placeIn(grid, area, measures) };
  });

const boxesOf = ({ spaces, edges }: Placed): readonly Box[] => [
  ...spaces.map(({ box }) => box),
  ...edges.map(({ box }) => box),
];
const sizeOf = ({ width, height }: Box) => width * height;
const overlap = (a: Box, b: Box) => {
  const across =
    Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const down =
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return Math.max(0, across) * Math.max(0, down);
};

describe("placeIn", () => {
  it("fills the window, with nothing over anything else", async () => {
    await fc.assert(
      fc.property(screens, ({ area, placed }) => {
        const boxes = boxesOf(placed);
        const sum = boxes.reduce((all, box) => all + sizeOf(box), 0);
        expect(sum / sizeOf(area)).toBeCloseTo(1, 6);
        for (const [i, box] of boxes.entries()) {
          expect(overlap(box, area)).toBeCloseTo(sizeOf(box), 3);
          for (const other of boxes.slice(i + 1))
            expect(overlap(box, other)).toBeCloseTo(0, 3);
        }
      }),
    );
  });

  it("has a place for every space, and never without the preview", async () => {
    await fc.assert(
      fc.property(screens, ({ grid, placed }) => {
        expect(placed.spaces.map(({ space }) => space)).toEqual(spacesIn(grid));
        for (const box of boxesOf(placed)) {
          expect(box.width).toBeGreaterThan(0);
          expect(box.height).toBeGreaterThan(0);
        }
      }),
    );
  });

  it("leaves no more of a folded space than its title or icons", async () => {
    await fc.assert(
      fc.property(screens, ({ measures, placed }) => {
        for (const { space, box, look } of placed.spaces) {
          expect(look !== "open").toBe(
            !holdsPreview(space) && measures.isFolded(space),
          );
          if (look === "bar")
            expect(box.height).toBeLessThanOrEqual(BarHeight + 1e-6);
          if (look === "strip")
            expect(box.width).toBeLessThanOrEqual(StripWidth + 1e-6);
        }
      }),
    );
  });
});

describe("a folded column", () => {
  const heights = fc.integer({ min: 0, max: 2000 });
  const groups = fc.uniqueArray(fc.string({ minLength: 1 }), {
    ...{ minLength: 2, maxLength: 12 },
  });

  it("has its icons close together, as far as there is room", async () => {
    await fc.assert(
      fc.property(groups, heights, (ids, height) => {
        const parts = ids.map((id): Space => ({ _tag: "space", panels: [id] }));
        const area = { left: 0, top: 0, width: StripWidth, height };
        const measures = { panel: () => undefined, isFolded: () => true };
        const { spaces } = placeIn(
          { _tag: "line", axis: "column", parts },
          ...([area, measures, "strip"] as const),
        );
        const all = spaces.slice(0, -1).map(({ box }) => box.height);
        for (const one of all) {
          expect(one).toBeCloseTo(all[0]!, 6);
          expect(one).toBeLessThanOrEqual(StripWidth * 1.5);
        }
      }),
    );
  });
});

describe("inPageOrder", () => {
  it("has the preview first, and the others as they were", async () => {
    await fc.assert(
      fc.property(screens, ({ placed: { spaces } }) => {
        const isPreview = ({ space }: Placed["spaces"][number]) =>
          frontOf(space) === PreviewId;
        const first = spaces.filter(isPreview);
        const ordered = inPageOrder(spaces);
        expect(ordered.slice(0, first.length)).toEqual(first);
        expect(ordered.slice(first.length)).toEqual(
          spaces.filter((one) => !isPreview(one)),
        );
      }),
    );
  });
});

describe("targetAt", () => {
  const points = fc.record({
    x: fc.double({ min: 0, max: 1, noNaN: true }),
    y: fc.double({ min: 0, max: 1, noNaN: true }),
  });

  it("is in the grid, and names a panel that is there", async () => {
    await fc.assert(
      fc.property(screens, points, ({ grid, area, placed }, at) => {
        const point = {
          x: area.left + at.x * area.width,
          y: area.top + at.y * area.height,
        };
        const target = targetAt(point, area, placed);
        if (!target) return;
        const { spot, mark } = target;
        // Only for one that is a part of another.
        if (spot._tag === "within") throw new Error("it has no host");
        expect(overlap(mark, area)).toBeCloseTo(sizeOf(mark), 3);
        if (spot._tag !== "along") expect(panelsIn(grid)).toContain(spot.panel);
        const added = "new";
        expect(panelsIn(put(grid, [added], spot))).toContain(added);
      }),
    );
  });

  it("is back in its host in the middle of that, and nowhere else", async () => {
    await fc.assert(
      fc.property(screens, points, ({ area, placed }, at) => {
        const point = {
          x: area.left + at.x * area.width,
          y: area.top + at.y * area.height,
        };
        const plain = targetAt(point, area, placed);
        for (const { space, box } of placed.spaces) {
          const host = frontOf(space);
          const target = targetAt(point, area, placed, host);
          if (target?.spot._tag !== "within") {
            expect(target).toEqual(plain);
            continue;
          }
          expect(target.mark).toBe(box);
          expect(plain?.spot).toEqual({ _tag: "with", panel: host });
          expect(point.y).toBeGreaterThanOrEqual(box.top + BarHeight);
        }
      }),
    );
  });

  it("is on the nearer side of a tab", async () => {
    await fc.assert(
      fc.property(areas, points, ids, (tab, at, panel) => {
        const point = { x: tab.left + at.x * tab.width, y: tab.top };
        const { spot, mark } = targetAtTab(point, panel, tab);
        const isBefore = at.x < 0.5;
        expect(spot).toEqual({
          ...{ _tag: "with", panel, at: isBefore ? "before" : "after" },
        });
        expect(overlap(mark, tab)).toBeCloseTo(sizeOf(mark), 3);
        const middle = mark.left + mark.width / 2;
        expect(middle < tab.left + tab.width / 2).toBe(isBefore);
      }),
    );
  });

  it("is nowhere over the middle of the preview or outside", async () => {
    const outside = fc.integer({ min: 1, max: 500 });
    await fc.assert(
      fc.property(screens, outside, ({ area, placed }, far) => {
        const preview = placed.spaces.find(
          ({ space }) => frontOf(space) === PreviewId,
        );
        fc.pre(preview !== undefined);
        const middle = halfOf(halfOf(preview.box, "left"), "top");
        const at = {
          x: middle.left + middle.width,
          y: middle.top + middle.height,
        };
        expect(targetAt(at, area, placed)).toBeNull();
        const out = { x: area.left - far, y: area.top };
        expect(targetAt(out, area, placed)).toBeNull();
      }),
    );
  });

  it("is a tab over the title of an open panel", async () => {
    await fc.assert(
      fc.property(screens, ({ grid, area, placed }) => {
        for (const { space, box, look } of placed.spaces) {
          const point = { x: box.left + box.width / 2, y: box.top + 5 };
          const isAtSide =
            point.x - area.left < 16 ||
            area.left + area.width - point.x < 16 ||
            area.top + area.height - point.y < 16;
          if (look !== "open" || isAtSide || box.height < BarHeight) continue;
          const panel = frontOf(space);
          expect(targetAt(point, area, placed)?.spot).toEqual({
            ...{ _tag: "with", panel },
          });
          expect(panel && spaceOf(grid, panel)).toEqual(space);
        }
      }),
    );
  });
});
