import type { Metrics } from "../../lib/edits/graph-layout";
import { useAtomValue } from "@effect/atom-react";
import { useMemo } from "react";
import { useNodeInView } from "../../hooks/edits/useNodeInView";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { selectedNodeAtom, stackAtom } from "../../lib/edits/edits-atoms";
import { layoutGraph } from "../../lib/edits/graph-layout";
import { GraphActions } from "./GraphActions";
import { GraphNode } from "./GraphNode";
import { GraphWires } from "./GraphWires";

/** Two branches fit in the panel as it starts. */
const Wide: Metrics = {
  node: { width: 156, height: 36 },
  joint: { width: 112, height: 32 },
  gap: { x: 32, y: 6 },
};

/** Every button in it is as large as a finger. */
const Small: Metrics = {
  node: { width: 136, height: 44 },
  joint: { width: 104, height: 44 },
  gap: { x: 24, y: 8 },
};

/** Of the room that a panel has for it. */
type Shape = "wide" | "tall";

/** Without a shape, it is as high as a small window can spare. */
const viewClass = (shape: Shape | undefined): string => {
  if (!shape) return "border-border max-h-[18dvh] shrink-0 border-b";
  return shape === "wide" ? "h-full" : "h-full flex-col-reverse";
};

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right. What is chosen here is what the tools change.
 */
export function StepGraph({ shape }: { shape?: Shape }) {
  const t = useWords();
  const metrics = useIsSmall() ? Small : Wide;
  const graph = useAtomValue(stackAtom);
  const { id: selected } = useAtomValue(selectedNodeAtom);
  const { width, height, nodes, wires } = useMemo(
    () => layoutGraph(graph, metrics),
    [graph, metrics],
  );
  const ref = useNodeInView(nodes.find(({ id }) => id === selected));

  return (
    <section
      aria-label={t("panel.steps")}
      className={`bg-surface flex ${viewClass(shape)}`}
    >
      <div
        ref={ref}
        className="scrollbar-thin min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
      >
        <div
          className="relative mx-auto box-content p-1"
          style={{ width, height }}
        >
          <GraphWires wires={wires} width={width} height={height} />
          <ol aria-label={t("graph")} className="relative m-0 list-none p-0">
            {nodes.map((node) => (
              <li
                key={node.id}
                className="absolute"
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                }}
              >
                <GraphNode node={node} isSelected={node.id === selected} />
              </li>
            ))}
          </ol>
        </div>
      </div>
      <GraphActions shape={shape} />
    </section>
  );
}
