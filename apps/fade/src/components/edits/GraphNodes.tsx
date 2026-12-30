import type { Carried } from "../../hooks/edits/useGraphDrag";
import type { PlacedNode } from "../../lib/edits/graph-layout";
import { NodeAttribute } from "../../hooks/edits/useGraphDrag";
import { GraphNode } from "./GraphNode";

/** Every node in its place, or where it is dragged to. */
export function GraphNodes({
  nodes,
  label,
  selected,
  carried,
  moving,
}: {
  nodes: readonly PlacedNode[];
  label: string;
  selected: string;
  carried: Carried | null;
  /** What is dragged, with all that is in it. */
  moving: readonly string[];
}) {
  return (
    <ol aria-label={label} className="relative m-0 list-none p-0">
      {nodes.map((node) => {
        const { id, x, y, width, height } = node;
        const by = moving.includes(id) ? carried?.by : undefined;
        return (
          <li
            key={id}
            {...{ [NodeAttribute]: id }}
            data-graph-carried={by ? true : undefined}
            className={`absolute ${by ? "z-10 opacity-80 shadow-lg" : ""}`}
            style={{
              ...{ left: x, top: y, width, height },
              transform: by && `translate(${by.x}px, ${by.y}px)`,
            }}
          >
            <GraphNode node={node} isSelected={id === selected} />
          </li>
        );
      })}
    </ol>
  );
}
