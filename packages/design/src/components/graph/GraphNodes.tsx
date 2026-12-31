import type { ReactNode } from "react";
import type { Carried } from "../../graph/grab";
import type { PlacedNode } from "../../graph/graph-layout";
import { NodeAttribute } from "../../graph/marks";
import { styleOf } from "./style-of";

/** Every node in its place, or where it is dragged to. */
export function GraphNodes({
  nodes,
  label,
  carried,
  moving,
  renderNode,
}: {
  nodes: readonly PlacedNode[];
  label: string;
  carried: Carried | null;
  /** What is dragged, with all that is in it. */
  moving: readonly string[];
  renderNode: (id: string) => ReactNode;
}) {
  return (
    <ol aria-label={label} className="studio-graph__nodes">
      {nodes.map((node) => {
        const { id } = node;
        const by = moving.includes(id) ? carried?.by : undefined;
        return (
          <li
            key={id}
            {...{ [NodeAttribute]: id }}
            data-graph-carried={by ? true : undefined}
            className="studio-graph__node"
            style={{
              ...styleOf(node),
              transform: by && `translate(${by.x}px, ${by.y}px)`,
            }}
          >
            {renderNode(id)}
          </li>
        );
      })}
    </ol>
  );
}
