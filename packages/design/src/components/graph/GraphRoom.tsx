import type { ReactNode } from "react";
import type { GraphMetrics, Size } from "../../graph/graph-layout";

const untilMiddle = ({ width }: { readonly width: number }): string =>
  `max(0.5rem, 50cqw - ${width / 2}px)`;

/**
 * The room around the graph. Beside it is enough to bring its first and its last
 * place to the middle, and no more: nobody can lose it past an edge. Above and
 * below it has none.
 */
export function GraphRoom({
  metrics: { node },
  next,
  children,
}: {
  metrics: GraphMetrics;
  /** The last place, as wide as it is now. */
  next: Size;
  children: ReactNode;
}) {
  return (
    <div
      className="studio-graph__room"
      style={{
        paddingLeft: untilMiddle(node),
        paddingRight: untilMiddle(next),
      }}
    >
      {children}
    </div>
  );
}
