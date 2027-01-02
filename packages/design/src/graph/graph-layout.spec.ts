import type { Place, Point } from "./graph-layout";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { emptyBranchesIn, graphs, metrics, stepsIn } from "../testings/graphs";
import { layoutGraph, NextPlace } from "./graph-layout";
import { placesIn } from "./places";

const isApart = (a: Place, b: Place) =>
  a.x + a.width <= b.x ||
  b.x + b.width <= a.x ||
  a.y + a.height <= b.y ||
  b.y + b.height <= a.y;

const leastWidths = {
  start: metrics.joint.width,
  split: metrics.joint.width,
  step: metrics.node.width,
  branch: metrics.node.width,
  next: metrics.next.width,
};

/** A graph, and how wide some of its places are with what they say. */
const measuredGraphs = graphs.chain((graph) => {
  const ids = ["start", ...placesIn(graph), NextPlace];
  return fc.record({
    graph: fc.constant(graph),
    widths: fc
      .dictionary(fc.constantFrom(...ids), fc.integer({ min: 1, max: 900 }))
      .map((widths) => new Map(Object.entries(widths))),
  });
});

describe("layoutGraph", () => {
  it("shows each step and empty branch once, apart and within bounds", async () => {
    await fc.assert(
      fc.property(graphs, (graph) => {
        const layout = layoutGraph(graph, metrics, "start");
        const { width, height } = layout;
        // The place for the next step is as good as one.
        const nodes = [...layout.nodes, { ...layout.next, id: "next" }];
        const wanted = [...stepsIn(graph), ...emptyBranchesIn(graph)];
        expect(nodes.map(({ id }) => id).sort()).toEqual(
          ["start", "next", ...wanted.map(({ id }) => id)].sort(),
        );
        for (const [index, node] of nodes.entries()) {
          expect(Math.min(node.x, node.y)).toBeGreaterThanOrEqual(0);
          expect(node.x + node.width).toBeLessThanOrEqual(width);
          expect(node.y + node.height).toBeLessThanOrEqual(height);
          for (const other of nodes.slice(index + 1)) {
            expect(isApart(node, other)).toBe(true);
          }
        }
      }),
    );
  });

  it("gives each place the width of what it says, apart from others", async () => {
    await fc.assert(
      fc.property(measuredGraphs, ({ graph, widths }) => {
        const { nodes, next, width } = layoutGraph(
          graph,
          metrics,
          "start",
          widths,
        );
        const places = [
          ...nodes,
          { ...next, kind: "next" as const, id: NextPlace },
        ];
        for (const [index, place] of places.entries()) {
          const said = widths.get(place.id) ?? 0;
          expect(place.width).toBe(Math.max(leastWidths[place.kind], said));
          expect(place.x + place.width).toBeLessThanOrEqual(width);
          for (const other of places.slice(index + 1)) {
            expect(isApart(place, other)).toBe(true);
          }
        }
      }),
    );
  });

  it("leads every wire on, from one node to another", async () => {
    await fc.assert(
      fc.property(graphs, (graph) => {
        const { nodes, wires, next } = layoutGraph(graph, metrics, "start");
        // Which nothing comes after.
        expect(next.x).toBeGreaterThan(Math.max(...nodes.map(({ x }) => x)));
        const at = (x: number, y: number, side: 0 | 1) =>
          [...nodes, next].filter(
            (node) =>
              node.x + side * node.width === x &&
              node.y + node.height / 2 === y,
          );
        for (const { from, to } of wires) {
          expect(at(from.x, from.y, 1)).toHaveLength(1);
          expect(at(to.x, to.y, 0)).toHaveLength(1);
          expect(to.x - from.x).toBeGreaterThanOrEqual(metrics.gap.x);
        }
        // All but the start are led to, a split by each of its branches.
        const ends = new Map(
          stepsIn(graph).map(({ id, branches }) => [id, branches?.length]),
        );
        const leads = nodes.map(({ id, x, y, height, kind }) => {
          const wanted = kind === "start" ? 0 : (ends.get(id) ?? 1);
          const led = wires.filter(
            ({ to }) => to.x === x && to.y === y + height / 2,
          );
          return led.length - wanted;
        });
        expect(leads.every((lead) => lead === 0)).toBe(true);
        expect(stepsIn(graph).length).toBeLessThan(nodes.length);
      }),
    );
  });

  it("has one place of its own for each that a step can go to", async () => {
    await fc.assert(
      fc.property(graphs, (graph) => {
        const { slots, width, height } = layoutGraph(graph, metrics, "start");
        expect(slots.map(({ after }) => after).sort()).toEqual(
          [...placesIn(graph)].sort(),
        );
        const middles = slots.map(
          (slot) => `${slot.x + slot.width / 2},${slot.y + slot.height / 2}`,
        );
        expect(new Set(middles).size).toBe(slots.length);
        for (const slot of slots) {
          expect(slot.x).toBeGreaterThan(metrics.joint.width);
          expect(slot.x).toBeLessThan(width + metrics.gap.x);
          expect(slot.y).toBeGreaterThanOrEqual(0);
          expect(slot.y + slot.height).toBeLessThanOrEqual(height);
        }
      }),
    );
  });

  it("offers a place on each wire, but where one is shown already", async () => {
    await fc.assert(
      fc.property(graphs, (graph) => {
        const { nodes, between } = layoutGraph(graph, metrics, "start");
        const empty = new Set(
          nodes.filter(({ kind }) => kind === "branch").map(({ id }) => id),
        );
        const last = graph.at(-1)!.id;
        expect(between.map(({ after }) => after).sort()).toEqual(
          placesIn(graph)
            .filter((id) => id !== last && !empty.has(id))
            .sort(),
        );
        const covers =
          ({ x, y }: Point) =>
          (node: Place) =>
            x > node.x &&
            x < node.x + node.width &&
            y > node.y &&
            y < node.y + node.height;
        for (const place of between) {
          expect(nodes.some(covers(place))).toBe(false);
        }
      }),
    );
  });
});
