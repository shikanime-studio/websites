import type { ReactNode } from "react";
import type { Metrics } from "../../lib/edits/graph-layout";

const untilMiddle = ({ width }: { readonly width: number }): string =>
  `max(0.5rem, 50cqw - ${width / 2}px)`;

/**
 * The room around the graph. Beside it is enough to bring its first and its last
 * place to the middle, and no more: nobody can lose it past an edge. Above and
 * below it has none.
 */
export function GraphRoom({
  metrics: { node, next },
  isPanel,
  children,
}: {
  metrics: Metrics;
  isPanel: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-h-full w-max items-center overflow-clip ${isPanel ? "py-2" : "py-1"}`}
      style={{
        paddingLeft: untilMiddle(node),
        paddingRight: untilMiddle(next),
      }}
    >
      {children}
    </div>
  );
}
