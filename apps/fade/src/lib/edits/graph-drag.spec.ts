import type { Graph } from "./edit-graph";
import type { Slot } from "./graph-layout";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { run } from "./edit-commands";
import { placeBefore, placesIn, placesOf, stepsIn } from "./edit-graph";
import { createEdits, globalLayer, GlobalLayerId, systemStamp } from "./edits";
import { isMovable, scrollAt, slotAt } from "./graph-drag";
import { anyGraph } from "./graph-fixture";
import { layoutGraph } from "./graph-layout";

const metrics = {
  node: { width: 120, height: 44 },
  joint: { width: 60, height: 28 },
  next: { width: 80, height: 36 },
  gap: { x: 32, y: 12 },
};

/** The steps of a photo, which start with the global one, and one of them. */
const stepOfPhoto = anyGraph
  .map((steps): Graph => [globalLayer, ...steps])
  .chain((graph) =>
    fc.record({
      graph: fc.constant(graph),
      id: fc.constantFrom(...stepsIn(graph).map((step) => step.id)),
    }),
  );

const middleOf = ({ x, y, width, height }: Slot) => ({
  x: x + width / 2,
  y: y + height / 2,
});

describe("slotAt", () => {
  it("finds each place where it is drawn, but for those that change nothing", async () => {
    await fc.assert(
      fc.property(stepOfPhoto, ({ graph, id }) => {
        const layout = layoutGraph(graph, metrics);
        const stays = [placeBefore(graph, id), ...placesOf(graph, id)];
        for (const slot of layout.slots) {
          const found = slotAt(layout, metrics, graph, id, middleOf(slot));
          const isKept = id === GlobalLayerId || stays.includes(slot.after);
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
      fc.property(stepOfPhoto, point, ({ graph, id }, at) => {
        const layout = layoutGraph(graph, metrics);
        const slot = slotAt(layout, metrics, graph, id, at);
        if (!slot) return;
        const { after } = slot;
        const edits = { ...createEdits(systemStamp), draft: graph };
        const command = { _tag: "moveStep", id, after } as const;
        const { draft } = Result.getOrThrow(run(edits, command, systemStamp));
        expect(placeBefore(draft, id)).toBe(after);
        expect([...placesIn(draft)].sort()).toEqual(
          [...placesIn(graph)].sort(),
        );
      }),
    );
  });

  it("finds none away from the graph", async () => {
    const away = fc.integer({ min: 200, max: 5000 });
    await fc.assert(
      fc.property(
        stepOfPhoto,
        away,
        fc.boolean(),
        ({ graph, id }, by, isUp) => {
          const layout = layoutGraph(graph, metrics);
          const y = isUp ? -by : layout.height + by;
          expect(
            slotAt(layout, metrics, graph, id, { x: 0, y }),
          ).toBeUndefined();
        },
      ),
    );
  });
});

describe("isMovable", () => {
  it("is so for every step but the global one", async () => {
    await fc.assert(
      fc.property(stepOfPhoto, ({ graph, id }) => {
        expect(isMovable(graph, id)).toBe(id !== GlobalLayerId);
        expect(isMovable(graph, "photo")).toBe(false);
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
