import type { ReactNode } from "react";
import type { Place, Point, Size } from "../../graph/graph-layout";
import type { OnWidth } from "../../graph/useWidths";
import { useRef } from "react";
import { NodeAttribute } from "../../graph/marks";
import { useOwnWidth } from "../../graph/useWidths";

/** A place in the graph, which grows with what is in it, and tells so. */
export function GraphPlace({
  id,
  at,
  least,
  by,
  onWidth,
  children,
}: {
  id: string;
  at: Place;
  least: Size;
  /** How far it is dragged. */
  by: Point | undefined;
  onWidth: OnWidth;
  children: ReactNode;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useOwnWidth(ref, id, onWidth);
  return (
    <li
      ref={ref}
      {...{ [NodeAttribute]: id }}
      data-graph-carried={by ? true : undefined}
      className="studio-graph__node"
      style={{
        ...{ left: at.x, top: at.y, height: at.height },
        minWidth: least.width,
        transform: by && `translate(${by.x}px, ${by.y}px)`,
      }}
    >
      {children}
    </li>
  );
}
