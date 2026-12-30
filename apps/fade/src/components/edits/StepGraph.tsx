import type { Metrics, Slot } from "../../lib/edits/graph-layout";
import { useAtomValue } from "@effect/atom-react";
import { useMemo } from "react";
import { useGraphDrag } from "../../hooks/edits/useGraphDrag";
import { useGraphView } from "../../hooks/edits/useGraphView";
import { useRenameKey } from "../../hooks/edits/useRenameKey";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { placesOf } from "../../lib/edits/edit-graph";
import {
  PhotoNodeId,
  selectedNodeAtom,
  shownUpToAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { layoutGraph } from "../../lib/edits/graph-layout";
import { GraphActions } from "./GraphActions";
import { GraphNodes } from "./GraphNodes";
import { GraphWires } from "./GraphWires";
import { StepMenu } from "./StepMenu";

/** Two branches fit in the panel as it starts. */
const Wide: Metrics = {
  node: { width: 208, height: 44 },
  joint: { width: 152, height: 44 },
  gap: { x: 32, y: 6 },
};

/** Every button in it is as large as a finger. */
const Small: Metrics = {
  node: { width: 184, height: 44 },
  joint: { width: 144, height: 44 },
  gap: { x: 24, y: 8 },
};

/** Of the room that a panel has for it. */
type Shape = "wide" | "tall";

/** Without a shape, it is as high as a small window can spare. */
const viewClass = (shape: Shape | undefined): string => {
  if (!shape) return "border-border max-h-[18dvh] shrink-0 border-b";
  return `h-full @container-size/steps ${shape === "wide" ? "" : "flex-col-reverse"}`;
};

/**
 * Around the graph is room, so that it can be moved until only an edge of it is
 * left. A small window has none to spare above and below.
 */
const roomClass = (shape: Shape | undefined): string =>
  shape
    ? "px-[calc(100cqw-3rem)] py-[calc(100cqh-2.5rem)]"
    : "px-[calc(100cqw-3rem)] py-1";

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right. What is chosen here is what the tools change. The graph is moved by
 * its background, and a step by dragging it to another place.
 */
export function StepGraph({ shape }: { shape?: Shape }) {
  const t = useWords();
  const metrics = useIsSmall() ? Small : Wide;
  const graph = useAtomValue(stackAtom);
  const { id: chosen } = useAtomValue(selectedNodeAtom);
  const selected =
    useAtomValue(shownUpToAtom) === PhotoNodeId ? PhotoNodeId : chosen;
  const layout = useMemo(() => layoutGraph(graph, metrics), [graph, metrics]);
  const { width, height, nodes, wires } = layout;
  const view = useGraphView(
    layout,
    nodes.find(({ id }) => id === selected),
  );
  const { panelRef, viewRef, graphRef, onScroll } = view;
  const { carried, handlers } = useGraphDrag(view, layout, metrics, graph);
  useRenameKey();

  return (
    <section
      ref={panelRef}
      aria-label={t("panel.steps")}
      className={`bg-surface flex ${viewClass(shape)}`}
    >
      <StepMenu nodes={nodes}>
        <div
          ref={viewRef}
          className={`min-h-0 min-w-0 flex-1 touch-pan-x touch-pan-y select-none overflow-auto overscroll-contain motion-safe:scroll-smooth [-webkit-touch-callout:none] [scrollbar-width:none] ${
            shape ? "[container-type:size]" : "[container-type:inline-size]"
          } ${carried ? "cursor-grabbing **:cursor-grabbing" : "cursor-grab active:cursor-grabbing"}`}
          onScroll={onScroll}
          {...handlers}
        >
          <div className={`w-max overflow-clip ${roomClass(shape)}`}>
            <div ref={graphRef} className="relative" style={{ width, height }}>
              <GraphWires wires={wires} width={width} height={height} />
              <GraphNodes
                nodes={nodes}
                label={t("graph")}
                selected={selected}
                carried={carried}
                moving={carried ? placesOf(graph, carried.id) : []}
              />
              {carried?.slot && <SlotMark slot={carried.slot} />}
            </div>
          </div>
        </div>
      </StepMenu>
      <GraphActions shape={shape} />
    </section>
  );
}

/** Where the step goes when it is let go. */
function SlotMark({ slot }: { slot: Slot }) {
  const { x, y, width, height } = slot;
  return (
    <div
      data-graph-slot
      className="bg-accent-bg pointer-events-none absolute z-20"
      style={{ left: x, top: y, width, height }}
    />
  );
}
