import type { ReactNode } from "react";
import type { Carried } from "../../graph/grab";
import type { GraphMetrics, PlacedNode } from "../../graph/graph-layout";
import type { OnWidth } from "../../graph/useWidths";
import { GraphPlace } from "./GraphPlace";

/** A start and a split are where wires meet. The others are places for steps. */
const leastOf = ({ kind }: PlacedNode, { node, joint }: GraphMetrics) =>
  kind === "start" || kind === "split" ? joint : node;

/** Every node in its place, or where it is dragged to. */
export function GraphNodes({
  nodes,
  metrics,
  label,
  carried,
  moving,
  renderNode,
  onWidth,
}: {
  nodes: readonly PlacedNode[];
  metrics: GraphMetrics;
  label: string;
  carried: Carried | null;
  /** What is dragged, with all that is in it. */
  moving: readonly string[];
  renderNode: (id: string) => ReactNode;
  onWidth: OnWidth;
}) {
  return (
    <ol aria-label={label} className="studio-graph__nodes">
      {nodes.map((node) => {
        const { id } = node;
        const by = moving.includes(id) ? carried?.by : undefined;
        return (
          <GraphPlace
            key={id}
            at={node}
            least={leastOf(node, metrics)}
            {...{ id, by, onWidth }}
          >
            {renderNode(id)}
          </GraphPlace>
        );
      })}
    </ol>
  );
}
