import type { ReactNode } from "react";
import type { GraphMetrics } from "../../graph/graph-layout";
import type { Graph } from "../../graph/places";
import type { GraphParts } from "./DrawnGraph";
import { useMemo } from "react";
import { layoutGraph } from "../../graph/graph-layout";
import { NodeAttribute } from "../../graph/marks";
import { useGraphDrag } from "../../graph/useGraphDrag";
import { useGraphView } from "../../graph/useGraphView";
import { useWidths } from "../../graph/useWidths";
import { DrawnGraph } from "./DrawnGraph";
import { GraphRoom } from "./GraphRoom";

export interface StudioGraphProps extends GraphParts {
  /** What the part of the page is called that the graph is in. */
  title: string;
  /** The steps, one after the other. One with branches splits. */
  graph: Graph;
  /** The id of what is before the first step. */
  start: string;
  /** The step that is kept in sight. */
  chosen: string;
  /** How large everything in it is at least. What says more grows wider. */
  metrics: GraphMetrics;
  /** It fills a panel, or is as high as its steps in a bar across the page. */
  room?: "panel" | "bar";
  /** What the graph is of. It is looked at anew once that is another one. */
  subject?: string | undefined;
  /** Whether a step stays where it is. */
  isFixed?: (id: string) => boolean;
  /** A step was dragged behind another one, or to the start of a branch. */
  onMove: (id: string, after: string) => void;
  /** A step was let go, which chooses it as a click does. */
  onChoose: (id: string) => void;
  /** Puts a menu around what the graph is seen through. */
  renderMenu?: (view: ReactNode) => ReactNode;
  /** What stands beside the graph, such as a question mark. */
  aside?: ReactNode;
}

const never = () => false;
const asItIs = (view: ReactNode) => view;

/** On a step or a button a double click has a use of its own. */
const isBeside = (target: EventTarget): boolean =>
  target instanceof Element &&
  target.closest(`button, [${NodeAttribute}]`) === null;

type Seen = Pick<
  StudioGraphProps,
  "graph" | "start" | "chosen" | "metrics" | "subject" | "onMove" | "onChoose"
> &
  Required<Pick<StudioGraphProps, "isFixed">>;

/** Where all of it is, which part is in sight, and what is dragged. */
function useGraph({ graph, start, chosen, metrics, subject, ...rest }: Seen) {
  const { isFixed, onMove, onChoose } = rest;
  const { widths, onWidth } = useWidths();
  const layout = useMemo(
    () => layoutGraph(graph, metrics, start, widths),
    [graph, metrics, start, widths],
  );
  const isMeasured = layout.nodes.every(({ id }) => widths.has(id));
  const place = layout.nodes.find(({ id }) => id === chosen);
  const looked = { layout, isMeasured, chosen: place, subject };
  const view = useGraphView(looked, graph.at(-1)?.id);
  const draggable = { graph, layout, metrics, isFixed };
  const drag = useGraphDrag(view, draggable, { onMove, onChoose });
  return { layout, onWidth, ...view, ...drag };
}

/**
 * Steps from left to right, which can split in branches that come together
 * again. The graph is moved by dragging it, and a step by staying on it first. A
 * double click on the background goes to the last step.
 */
export function StudioGraph({
  title,
  room = "panel",
  subject,
  isFixed = never,
  renderMenu = asItIs,
  aside,
  ...graph
}: StudioGraphProps) {
  const all = useGraph({ ...graph, subject, isFixed });
  const { layout, carried, handlers, panelRef, viewRef, graphRef } = all;
  return (
    <section
      ref={panelRef}
      aria-label={title}
      className="studio-graph"
      data-room={room}
    >
      {renderMenu(
        <div
          ref={viewRef}
          className="studio-graph__view"
          data-carrying={carried ? "" : undefined}
          onScroll={all.onScroll}
          onDoubleClick={({ target }) => {
            if (isBeside(target)) all.toLastStep();
          }}
          {...handlers}
        >
          <GraphRoom metrics={graph.metrics} next={layout.next}>
            <DrawnGraph
              ref={graphRef}
              graph={graph.graph}
              metrics={graph.metrics}
              onWidth={all.onWidth}
              layout={layout}
              carried={carried}
              label={graph.label}
              renderNode={graph.renderNode}
              renderNext={graph.renderNext}
              renderInsert={graph.renderInsert}
            />
          </GraphRoom>
        </div>,
      )}
      {aside ? <div className="studio-graph__aside">{aside}</div> : null}
    </section>
  );
}
