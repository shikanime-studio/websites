import type { Graph } from "../../graph/places";
import * as fc from "fast-check";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";
import { layoutGraph } from "../../graph/graph-layout";
import { NodeAttribute } from "../../graph/marks";
import { moveStep, placeBefore, placesIn } from "../../graph/places";
import { graphs, metrics } from "../../testings/graphs";
import { StudioGraph } from "./StudioGraph";
import "../../graph.css";

/** An app that keeps the graph, and tells of each change. */
function Kept({
  first,
  onGraph,
  onChoose,
}: {
  first: Graph;
  onGraph: (graph: Graph) => void;
  onChoose: (id: string) => void;
}) {
  const [graph, setGraph] = useState(first);
  return (
    <div style={{ width: 900, height: 400 }}>
      <StudioGraph
        title="Steps"
        label="Graph"
        graph={graph}
        start="start"
        chosen="start"
        metrics={metrics}
        onMove={(id, after) => {
          const moved = moveStep(graph, id, after);
          setGraph(moved);
          onGraph(moved);
        }}
        onChoose={onChoose}
        renderNode={(id) => <button type="button">{id}</button>}
        renderNext={() => <button type="button">Add</button>}
      />
    </div>
  );
}

const show = async (first: Graph) => {
  await cleanup();
  const onGraph = vi.fn<(graph: Graph) => void>();
  const onChoose = vi.fn<(id: string) => void>();
  await render(<Kept {...{ first, onGraph, onChoose }} />);
  await expect
    .element(page.getByRole("list", { name: "Graph" }))
    .toBeInTheDocument();
  return { onGraph, onChoose };
};

const nodeOf = (id: string) => {
  const node = document.querySelector(`[${NodeAttribute}="${id}"]`);
  if (!node) throw new Error(`There is no ${id}`);
  return node;
};

describe("the graph", () => {
  it("draws every node where the layout has it", async () => {
    await fc.assert(
      fc.asyncProperty(graphs, async (graph) => {
        await show(graph);
        const start = nodeOf("start").getBoundingClientRect();
        const { nodes } = layoutGraph(graph, metrics, "start");
        const [first] = nodes;
        for (const { id, x, y, width, height } of nodes) {
          const box = nodeOf(id).getBoundingClientRect();
          expect(box.left - start.left).toBeCloseTo(x, 1);
          expect(box.top - start.top).toBeCloseTo(y - (first?.y ?? 0), 1);
          expect([box.width, box.height]).toEqual([width, height]);
        }
      }),
      { numRuns: 15, endOnFailure: true },
    );
  });

  it("moves a step that is dragged after a while, and chooses it", async () => {
    const line = ["a", "b", "c"].map((id) => ({ id }));
    const { onGraph, onChoose } = await show(line);
    const [from, to] = [nodeOf("c"), nodeOf("a")];
    const at = ({ left, top, width, height }: DOMRect, across: number) => ({
      clientX: left + width * across,
      clientY: top + height / 2,
      ...{ bubbles: true, pointerId: 1, pointerType: "mouse", button: 0 },
    });
    // The browser only captures a pointer that there really is.
    vi.spyOn(Element.prototype, "setPointerCapture").mockReturnValue();
    const point = (type: string, on: Element, across: number) =>
      from.dispatchEvent(
        new PointerEvent(type, at(on.getBoundingClientRect(), across)),
      );
    point("pointerdown", from, 0.5);
    await expect.poll(() => from.hasAttribute("data-graph-carried")).toBe(true);
    point("pointermove", to, 1);
    await expect
      .poll(() => document.querySelector("[data-graph-slot]"))
      .not.toBeNull();
    point("pointerup", to, 1);
    await expect.poll(() => onGraph.mock.calls).toHaveLength(1);
    const [[moved] = [line]] = onGraph.mock.calls;
    expect(placesIn(moved)).toEqual(["a", "c", "b"]);
    expect(placeBefore(moved, "c")).toBe("a");
    expect(onChoose).toHaveBeenCalledWith("c");
  });

  it("goes to the last step at a double click beside the steps", async () => {
    const line = Array.from({ length: 20 }, (_none, id) => ({ id: `${id}` }));
    await show(line);
    const last = page.getByRole("button", { name: "19", exact: true });
    await expect.element(last).not.toBeInViewport();
    const view = document.querySelector(".studio-graph__view");
    if (!view) throw new Error("There is no view");
    await userEvent.dblClick(view, { position: { x: 5, y: 5 } });
    await expect.element(last).toBeInViewport();
  });
});
