import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { middleOfSight } from "./graph-view";

const length = fc.integer({ min: 40, max: 2000 });
const sights = fc.record({
  graph: length,
  view: length,
  aside: fc.integer({ min: -400, max: 400 }),
  at: fc.double({ min: 0, max: 1, noNaN: true }),
});

type Sights = typeof sights extends fc.Arbitrary<infer A> ? A : never;

/** Where the graph is on screen, from the middle of the panel. */
function placeOf({ graph, view, aside, at }: Sights) {
  const sight = { graph, view, aside, chosen: at * graph };
  const start = -aside - middleOfSight(sight);
  const side = { start: -aside - view / 2, end: -aside + view / 2 };
  return { start, end: start + graph, chosen: start + sight.chosen, side };
}

describe("middleOfSight", () => {
  it("shows all of a graph that fits, in the middle of the panel if it can", async () => {
    await fc.assert(
      fc.property(sights, (sight) => {
        fc.pre(sight.graph <= sight.view);
        const { start, end, side } = placeOf(sight);
        expect(start).toBeGreaterThanOrEqual(side.start - 1e-6);
        expect(end).toBeLessThanOrEqual(side.end + 1e-6);
        const isCentered = Math.abs(start + end) < 1e-6;
        const isAtSide =
          Math.min(start - side.start, side.end - end) < 8 + 1e-6;
        expect(isCentered || isAtSide).toBe(true);
      }),
    );
  });

  it("fills the view with a longer graph, and has the chosen step in it", async () => {
    await fc.assert(
      fc.property(sights, (sight) => {
        fc.pre(sight.graph > sight.view);
        const { start, end, chosen, side } = placeOf(sight);
        expect(start).toBeLessThanOrEqual(side.start + 8 + 1e-6);
        expect(end).toBeGreaterThanOrEqual(side.end - 8 - 1e-6);
        expect(chosen).toBeGreaterThanOrEqual(side.start - 1e-6);
        expect(chosen).toBeLessThanOrEqual(side.end + 1e-6);
      }),
    );
  });
});
