import type { Arrangement, Dock, Panel } from "./panels";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  arrange,
  canBeIn,
  dockAt,
  dockOf,
  Docks,
  fillOf,
  initialArrangement,
  movePanel,
  panelBelow,
  Panels,
} from "./panels";

const panel = fc.constantFrom(...Panels);
const dock = fc.constantFrom(...Docks);
/** What may be stored: panels twice, missing, or where they cannot be. */
const stored = fc.record(
  { left: fc.array(panel), right: fc.array(panel), bottom: fc.array(panel) },
  { requiredKeys: [] },
);
const arrangement = stored.map((found) => arrange(found));

const expectWhole = (all: Arrangement) => {
  const placed = Docks.flatMap((at) => all[at]);
  expect([...placed].sort()).toEqual([...Panels].sort());
  for (const at of Docks) {
    expect(all[at].every((one) => canBeIn(one, at))).toBe(true);
  }
};

describe("arrange", () => {
  it("has every panel once, where it can be, whatever was stored", async () => {
    await fc.assert(
      fc.property(stored, (found) => {
        expectWhole(arrange(found));
      }),
    );
    expect(arrange()).toEqual(initialArrangement);
  });

  it("changes nothing in what it gave", async () => {
    await fc.assert(
      fc.property(arrangement, (all) => {
        expect(arrange(all)).toEqual(all);
      }),
    );
  });
});

describe("movePanel", () => {
  it("puts it where it was asked to, and leaves the others in order", async () => {
    await fc.assert(
      fc.property(
        arrangement,
        panel,
        dock,
        fc.option(panel, { nil: undefined }),
        (all, moved, to, before) => {
          const after = movePanel(all, moved, to, before);
          expectWhole(after);
          if (!canBeIn(moved, to) || before === moved) {
            expect(after).toBe(all);
            return;
          }
          expect(dockOf(after, moved)).toBe(to);
          const next = after[to][after[to].indexOf(moved) + 1];
          const isThere = before !== undefined && all[to].includes(before);
          expect(next).toBe(isThere ? before : undefined);
          const others = (from: Arrangement, at: Dock) =>
            from[at].filter((one) => one !== moved);
          for (const at of Docks) {
            expect(others(after, at)).toEqual(others(all, at));
          }
        },
      ),
    );
  });
});

describe("fillOf", () => {
  it("is one of those that are shown, if any is", async () => {
    await fc.assert(
      fc.property(fc.uniqueArray(panel), (shown) => {
        const fill = fillOf(shown);
        if (shown.length === 0) expect(fill).toBeUndefined();
        else expect(shown).toContain(fill);
      }),
    );
  });
});

describe("where a dragged panel goes", () => {
  const area = { left: 10, top: 50, width: 1000, height: 600 };

  it("is only where it can be", async () => {
    const point = fc.record({ x: fc.nat(1200), y: fc.nat(800) });
    await fc.assert(
      fc.property(panel, point, (moved, at) => {
        const to = dockAt(moved, at, area);
        if (to) expect(canBeIn(moved, to)).toBe(true);
      }),
    );
    expect(dockAt("steps", { x: 500, y: 600 }, area)).toBe("bottom");
    expect(dockAt("tools", { x: 500, y: 600 }, area)).toBeNull();
    expect(dockAt("tools", { x: 60, y: 300 }, area)).toBe("left");
  });

  it("is above the first panel whose middle is lower", () => {
    const boxes = (["scopes", "tools"] satisfies Panel[]).map((one, i) => ({
      ...{ panel: one, top: i * 100, height: 100 },
    }));
    expect([20, 80, 160].map((y) => panelBelow(y, boxes))).toEqual([
      ...["scopes", "tools", undefined],
    ]);
  });
});
