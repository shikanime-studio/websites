import type { Arrangement, Dock, PanelSpot, StoredArrangement } from "./panels";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  arrange,
  canBeIn,
  dockAt,
  dockOf,
  Docks,
  fillOf,
  movePanel,
  panelBelow,
} from "./panels";
import { Places } from "./workspaces";

/** Few, so that what is stored often names those that there are. */
const id = fc.constantFrom("a", "b", "c", "d", "e", "f");
const dock = fc.constantFrom(...Docks);
const spot: fc.Arbitrary<PanelSpot> = fc.record({
  id,
  docks: fc
    .uniqueArray(dock, { minLength: 1 })
    .map(([first, ...others]) => [first!, ...others] as const),
  order: fc.nat(3),
  stretch: fc.nat(3),
  places: fc.subarray([...Places], { minLength: 1 }),
});
const spots = fc.uniqueArray(spot, {
  minLength: 1,
  maxLength: 6,
  selector: (one) => one.id,
});
/** What may be stored: twice, unknown, missing, or where it cannot be. */
const stored: fc.Arbitrary<StoredArrangement> = fc.record(
  { left: fc.array(id), right: fc.array(id), bottom: fc.array(id) },
  { requiredKeys: [] },
);
/** Panels, and one of them. */
const oneOf = spots.chain((panels) =>
  fc.tuple(fc.constant(panels), fc.constantFrom(...panels)),
);

const idsIn = (all: StoredArrangement) => Docks.flatMap((at) => all[at] ?? []);
const without = (all: Arrangement, gone: string) =>
  Docks.map((at) => all[at].filter((one) => one !== gone));

const expectWhole = (panels: readonly PanelSpot[], all: Arrangement) => {
  const placed = idsIn(all);
  expect(new Set(placed).size).toBe(placed.length);
  for (const panel of panels) {
    const at = dockOf(all, panel.id);
    expect(at !== undefined && canBeIn(panel, at)).toBe(true);
  }
};

describe("arrange", () => {
  it("has every panel once, where it can be, whatever was stored", async () => {
    await fc.assert(
      fc.property(spots, stored, (panels, found) => {
        expectWhole(panels, arrange(panels, found));
      }),
    );
  });

  it("starts each in its first dock, by their order", async () => {
    await fc.assert(
      fc.property(spots, (panels) => {
        const all = arrange(panels);
        for (const at of Docks) {
          const orders = all[at].map((one) => {
            const panel = panels.find((other) => other.id === one)!;
            expect(panel.docks[0]).toBe(at);
            return panel.order;
          });
          expect(orders).toEqual([...orders].sort((a, b) => a - b));
        }
      }),
    );
  });

  it("changes nothing in what it gave, in whatever order they come", async () => {
    await fc.assert(
      fc.property(spots, stored, (panels, found) => {
        const all = arrange(panels, found);
        expect(arrange(panels, all)).toEqual(all);
        expect(arrange([...panels].reverse(), found)).toEqual(all);
      }),
    );
  });

  it("moves no other panel for one that is new", async () => {
    await fc.assert(
      fc.property(oneOf, stored, ([panels, added], found) => {
        const others = panels.filter((panel) => panel !== added);
        const left = found.left?.filter((one) => one !== added.id) ?? [];
        const right = found.right?.filter((one) => one !== added.id) ?? [];
        const bottom = found.bottom?.filter((one) => one !== added.id) ?? [];
        const before = arrange(others, { left, right, bottom });
        const after = arrange(panels, before);
        expect(without(after, added.id)).toEqual(without(before, added.id));
        expect(dockOf(after, added.id)).toBe(added.docks[0]);
      }),
    );
  });

  it("keeps the spot of one that is gone until it is back", async () => {
    await fc.assert(
      fc.property(oneOf, stored, ([panels, gone], found) => {
        const all = arrange(panels, found);
        const others = panels.filter((panel) => panel !== gone);
        expect(arrange(others, all)).toEqual(all);
      }),
    );
  });
});

describe("movePanel", () => {
  it("puts it where it was asked to, and leaves the others in order", async () => {
    await fc.assert(
      fc.property(
        oneOf,
        stored,
        dock,
        fc.option(id, { nil: undefined }),
        ([panels, moved], found, to, before) => {
          const all = arrange(panels, found);
          const after = movePanel(all, moved, to, before);
          expectWhole(panels, after);
          if (!canBeIn(moved, to) || before === moved.id) {
            expect(after).toBe(all);
            return;
          }
          expect(dockOf(after, moved.id)).toBe(to);
          const next = after[to][after[to].indexOf(moved.id) + 1];
          const isThere = before !== undefined && all[to].includes(before);
          expect(next).toBe(isThere ? before : undefined);
          expect(without(after, moved.id)).toEqual(without(all, moved.id));
        },
      ),
    );
  });
});

describe("fillOf", () => {
  it("is the one that is shown that stretches most", async () => {
    await fc.assert(
      fc.property(spots, (shown) => {
        const fill = fillOf(shown)!;
        expect(shown).toContain(fill);
        expect(fill.stretch).toBe(Math.max(...shown.map((one) => one.stretch)));
        expect(fillOf([...shown].reverse())).toBe(fill);
      }),
    );
    expect(fillOf([])).toBeUndefined();
  });
});

describe("where a dragged panel goes", () => {
  const area = { left: 10, top: 50, width: 1000, height: 600 };
  const at = (...docks: readonly [Dock, ...Dock[]]): PanelSpot => ({
    ...{ id: "a", docks, order: 0, stretch: 0, places: Places },
  });

  it("is only where it can be", async () => {
    const point = fc.record({ x: fc.nat(1200), y: fc.nat(800) });
    await fc.assert(
      fc.property(spot, point, (moved, where) => {
        const to = dockAt(moved, where, area);
        if (to) expect(canBeIn(moved, to)).toBe(true);
      }),
    );
    const low = { x: 500, y: 600 };
    expect(dockAt(at("bottom", "left"), low, area)).toBe("bottom");
    expect(dockAt(at("right", "left"), low, area)).toBeNull();
    expect(dockAt(at("right", "left"), { x: 60, y: 300 }, area)).toBe("left");
  });

  it("is above the first panel whose middle is lower", () => {
    const boxes = ["scopes", "tools"].map((one, i) => ({
      ...{ id: one, top: i * 100, height: 100 },
    }));
    expect([20, 80, 160].map((y) => panelBelow(y, boxes))).toEqual([
      ...["scopes", "tools", undefined],
    ]);
  });
});
