import type { Place } from "./graph-layout";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { nodeOf, placesIn, stepsIn } from "./edit-graph";
import { anyGraph } from "./graph-fixture";
import { layoutGraph } from "./graph-layout";

const metrics = {
  node: { width: 120, height: 44 },
  joint: { width: 60, height: 28 },
  gap: { x: 32, y: 12 },
};

const isApart = (a: Place, b: Place) =>
  a.x + a.width <= b.x ||
  b.x + b.width <= a.x ||
  a.y + a.height <= b.y ||
  b.y + b.height <= a.y;

describe("layoutGraph", () => {
  it("shows each step and empty branch once, apart and within bounds", async () => {
    await fc.assert(
      fc.property(anyGraph, (graph) => {
        const { nodes, width, height } = layoutGraph(graph, metrics);
        const wanted = placesIn(graph).filter((id) => nodeOf(graph, id));
        expect(nodes.map(({ id }) => id).sort()).toEqual(
          ["photo", ...wanted].sort(),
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

  it("leads every wire on, from one node to another", async () => {
    await fc.assert(
      fc.property(anyGraph, (graph) => {
        const { nodes, wires } = layoutGraph(graph, metrics);
        const at = (x: number, y: number, side: 0 | 1) =>
          nodes.filter(
            (node) =>
              node.x + side * node.width === x &&
              node.y + node.height / 2 === y,
          );
        for (const { from, to } of wires) {
          expect(at(from.x, from.y, 1)).toHaveLength(1);
          expect(at(to.x, to.y, 0)).toHaveLength(1);
          expect(to.x - from.x).toBeGreaterThanOrEqual(metrics.gap.x);
        }
        // All but the photo are led to, a split by each of its branches.
        const leads = nodes.map(({ x, y, height, kind, ...node }) => {
          const wanted =
            kind === "photo"
              ? 0
              : "split" in node
                ? node.split.branches.length
                : 1;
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
});
