import type { ReactNode, RefObject } from "react";
import type { Carried } from "../../graph/grab";
import type { GraphLayout, GraphMetrics } from "../../graph/graph-layout";
import type { Graph } from "../../graph/places";
import type { OnWidth } from "../../graph/useWidths";
import { placesOf } from "../../graph/places";
import { GraphNext } from "./GraphNext";
import { GraphNodes } from "./GraphNodes";
import { GraphWires } from "./GraphWires";
import { styleOf } from "./style-of";

export interface GraphParts {
  /** What the list of steps is called. */
  label: string;
  /** What a step says, the start of the graph, or a branch without a step. */
  renderNode: (id: string) => ReactNode;
  /** What is after the last step, to add another one. */
  renderNext: () => ReactNode;
  /** A small button between two steps, to add one after this step or start. */
  renderInsert?: ((after: string) => ReactNode) | undefined;
}

/** The nodes, their wires, and the places for more. */
export function DrawnGraph({
  ref,
  graph,
  metrics,
  layout: { width, height, nodes, wires, next, between },
  carried,
  label,
  onWidth,
  renderNode,
  renderNext,
  renderInsert,
}: GraphParts & {
  ref: RefObject<HTMLDivElement | null>;
  graph: Graph;
  metrics: GraphMetrics;
  onWidth: OnWidth;
  layout: GraphLayout;
  carried: Carried | null;
}) {
  return (
    <div ref={ref} className="studio-graph__all" style={{ width, height }}>
      <GraphWires wires={wires} width={width} height={height} />
      <GraphNodes
        {...{ nodes, metrics, label, carried, renderNode, onWidth }}
        moving={carried ? placesOf(graph, carried.id) : []}
      />
      {renderInsert &&
        between.map(({ after, x, y }) => (
          <div
            key={after}
            data-graph-insert={after}
            className="studio-graph__insert"
            style={{ left: x, top: y }}
          >
            {renderInsert(after)}
          </div>
        ))}
      <GraphNext at={next} least={metrics.next} onWidth={onWidth}>
        {renderNext()}
      </GraphNext>
      {carried?.slot && (
        <div
          data-graph-slot
          className="studio-graph__slot"
          style={styleOf(carried.slot)}
        />
      )}
    </div>
  );
}
