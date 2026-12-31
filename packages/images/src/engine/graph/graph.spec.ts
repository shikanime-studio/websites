import type { Graph } from "./graph";
import type { Overlay } from "./overlay";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import { GraphSchema, inputOf, overlaysOf } from "./graph";

const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.constantFrom<Overlay["modules"]>({}, { light: { exposure: 1 } }),
  mask: fc.constant({ kind: "all" as const }),
  opacity: fc.constantFrom(0, 1),
});

describe("graphSchema", () => {
  it("can be sent as text, however deep it splits", async () => {
    const json = Schema.fromJsonString(GraphSchema);
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const text = Schema.encodeSync(json)(graph);
        expect(Schema.decodeSync(json)(text)).toEqual(graph);
      }),
    );
  });

  it("takes a plain list of overlays, and refuses half a split", () => {
    const plain = { modules: {}, mask: { kind: "all" }, opacity: 1 };
    expect(Schema.is(GraphSchema)([plain, plain])).toBe(true);
    expect(Schema.is(GraphSchema)([{ branches: [], opacity: 1 }])).toBe(false);
  });
});

describe("overlaysOf", () => {
  it("has every overlay once, in the order they are drawn", async () => {
    await fc.assert(
      fc.property(anyGraph(overlay), (graph) => {
        const visit = (part: Graph): Overlay[] => {
          const seen: Overlay[] = [];
          for (const step of part) {
            if ("branches" in step) {
              for (const branch of step.branches) seen.push(...visit(branch));
            } else {
              seen.push(step);
            }
          }
          return seen;
        };
        const list = overlaysOf(graph);
        const expected = visit(graph);
        expect(list).toHaveLength(expected.length);
        list.forEach((item, i) => expect(item).toBe(expected[i]));
        // A list without branches is itself.
        expect(overlaysOf(list)).toEqual(list);
      }),
    );
  });
});

describe("inputOf", () => {
  /** Overlays that all show. */
  const shown = anyGraph(
    fc.constant({ modules: {}, mask: { kind: "all" as const }, opacity: 1 }),
  );
  /** What is drawn before a place: not the other branches of its splits. */
  function before(graph: Graph, place: number): Graph {
    const seen: Array<Graph[number]> = [];
    let first = 0;
    for (const step of graph) {
      const count = overlaysOf([step]).length;
      if (place < first + count) {
        if (!("branches" in step)) return seen;
        for (const branch of step.branches) {
          const size = overlaysOf(branch).length;
          if (place < first + size) {
            return [...seen, ...before(branch, place - first)];
          }
          first += size;
        }
      }
      seen.push(step);
      first += count;
    }
    return seen;
  }
  /** Without the overlays that do nothing. */
  const drawn = (graph: Graph) =>
    graph.filter((step) => "branches" in step || step.opacity > 0);

  it("draws what comes before an overlay, and keeps all places", async () => {
    await fc.assert(
      fc.property(shown, fc.nat(), (graph, seed) => {
        const { length } = overlaysOf(graph);
        if (length === 0) return;
        const place = seed % length;
        const input = inputOf(graph, place);
        expect(overlaysOf(input)).toHaveLength(length);
        expect(drawn(input)).toEqual(before(graph, place));
      }),
    );
  });
});
