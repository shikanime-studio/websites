import type { Slot } from "./graph-layout";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { graphs, metrics, stepsIn } from "../testings/graphs";
import { isMovable, scrollAt, slotAt } from "./graph-drag";
import { layoutGraph } from "./graph-layout";
import { moveStep, placeBefore, placesIn, placesOf } from "./places";

/** A graph, one of its steps, and those that may not move. */
const stepOfGraph = graphs.chain((graph) => {
  const ids = stepsIn(graph).map((step) => step.id);
  return fc.record({
    graph: fc.constant(graph),
    id: fc.constantFrom(...ids),
    fixed: fc.subarray(ids, { maxLength: 1 }),
  });
});

const rulesOf = (fixed: readonly string[]) => ({
  ...{ metrics, isFixed: (id: string) => fixed.includes(id) },
});
const drawn = (graph: Parameters<typeof layoutGraph>[0]) =>
  layoutGraph(graph, metrics, "start");

const middleOf = ({ x, y, width, height }: Slot) => ({
  x: x + width / 2,
  y: y + height / 2,
});

describe("slotAt", () => {
  it("finds each place where it is drawn, but for those that change nothing", async () => {
    await fc.assert(
      fc.property(stepOfGraph, ({ graph, id, fixed }) => {
        const layout = drawn(graph);
        const stays = [placeBefore(graph, id), ...placesOf(graph, id)];
        for (const slot of layout.slots) {
          const found = slotAt(
            layout,
            rulesOf(fixed),
            graph,
            id,
            middleOf(slot),
          );
          const isKept =
            !isMovable(graph, id, rulesOf(fixed).isFixed) ||
            stays.includes(slot.after);
          expect(found).toEqual(isKept ? undefined : slot);
        }
      }),
    );
  });

  it("only finds places that a step can be moved to, and lands there", async () => {
    const point = fc.record({
      x: fc.integer({ min: -200, max: 2000 }),
      y: fc.integer({ min: -200, max: 600 }),
    });
    await fc.assert(
      fc.property(stepOfGraph, point, ({ graph, id, fixed }, at) => {
        const layout = drawn(graph);
        const slot = slotAt(layout, rulesOf(fixed), graph, id, at);
        if (!slot) return;
        const { after } = slot;
        const moved = moveStep(graph, id, after);
        expect(placeBefore(moved, id)).toBe(after);
        expect([...placesIn(moved)].sort()).toEqual(
          [...placesIn(graph)].sort(),
        );
      }),
    );
  });

  it("finds none away from the graph", async () => {
    const away = fc.integer({ min: 200, max: 5000 });
    await fc.assert(
      fc.property(
        stepOfGraph,
        away,
        fc.boolean(),
        ({ graph, id, fixed }, by, isUp) => {
          const layout = drawn(graph);
          const y = isUp ? -by : layout.height + by;
          expect(
            slotAt(layout, rulesOf(fixed), graph, id, { x: 0, y }),
          ).toBeUndefined();
        },
      ),
    );
  });
});

describe("isMovable", () => {
  it("is so for every step but the first and what is fixed", async () => {
    await fc.assert(
      fc.property(stepOfGraph, ({ graph, id, fixed }) => {
        const { isFixed } = rulesOf(fixed);
        const isFirst = placesIn(graph)[0] === placesOf(graph, id)[0];
        expect(isMovable(graph, id, isFixed)).toBe(!isFixed(id) && !isFirst);
        expect(isMovable(graph, "start", isFixed)).toBe(false);
      }),
    );
  });
});

describe("scrollAt", () => {
  const size = fc.integer({ min: 40, max: 2000 });
  const part = fc.double({ min: -1, max: 2, noNaN: true });

  it("scrolls towards the closer edge, and not in the middle", async () => {
    await fc.assert(
      fc.property(size, part, (all, at) => {
        const beyond = { start: -1, end: all + 1 };
        const speed = scrollAt(at * all, all, beyond);
        expect(Math.abs(speed)).toBeLessThanOrEqual(10);
        // The same from the other side.
        expect(scrollAt(all - at * all, all, beyond)).toBeCloseTo(-speed);
        expect(scrollAt(all / 2, all, beyond)).toBeCloseTo(0);
        if (at <= 0) expect(speed).toBe(-10);
      }),
    );
  });

  it("only goes where some of the graph is out of sight", async () => {
    const ends = fc.record({
      start: fc.integer({ min: -500, max: 500 }),
      end: fc.integer({ min: 0, max: 3000 }),
    });
    await fc.assert(
      fc.property(size, part, ends, (all, at, graph) => {
        const speed = scrollAt(at * all, all, graph);
        if (speed < 0) expect(graph.start).toBeLessThan(0);
        if (speed > 0) expect(graph.end).toBeGreaterThan(all);
      }),
    );
  });
});
