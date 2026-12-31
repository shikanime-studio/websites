import type { Metrics, Place, Slot } from "../../lib/edits/graph-layout";
import { useAtomValue } from "@effect/atom-react";
import { useMemo } from "react";
import { NodeAttribute, useGraphDrag } from "../../hooks/edits/useGraphDrag";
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
import { Explain } from "../controls/Explain";
import { AddStep } from "./AddStep";
import { GraphNodes } from "./GraphNodes";
import { GraphWires } from "./GraphWires";
import { InsertStep } from "./InsertStep";
import { StepMenu } from "./StepMenu";

const styleOf = ({ x, y, width, height }: Place) => ({
  ...{ left: x, top: y },
  ...{ width, height },
});

/** Two branches fit in the panel as it starts. */
const Wide: Metrics = {
  node: { width: 208, height: 44 },
  joint: { width: 152, height: 44 },
  next: { width: 152, height: 44 },
  gap: { x: 32, y: 6 },
};

/** Every button in it is as large as a finger. */
const Small: Metrics = {
  node: { width: 184, height: 44 },
  joint: { width: 144, height: 44 },
  next: { width: 44, height: 44 },
  gap: { x: 24, y: 8 },
};

/** Outside of a panel, it is as high as a small window can spare. */
const viewClass = (isPanel: boolean): string =>
  isPanel ? "h-full" : "border-border max-h-[18dvh] shrink-0 border-b";

/**
 * Around the graph is room, so that it can be moved until only an edge of it is
 * left. A small window has none to spare above and below.
 */
const roomClass = (isPanel: boolean): string =>
  isPanel
    ? "px-[calc(100cqw-3rem)] py-[calc(100cqh-2.5rem)]"
    : "px-[calc(100cqw-3rem)] py-1";

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right, and after the last a place for the next one. What is chosen here is what
 * the tools change. The graph is moved by its background, and a step by dragging
 * it to another place. A double click on the background goes to the last step.
 */
export function StepGraph({ isPanel = false }: { isPanel?: boolean }) {
  const t = useWords();
  const isSmall = useIsSmall();
  const metrics = isSmall ? Small : Wide;
  const graph = useAtomValue(stackAtom);
  const { id: chosen } = useAtomValue(selectedNodeAtom);
  const selected =
    useAtomValue(shownUpToAtom) === PhotoNodeId ? PhotoNodeId : chosen;
  const layout = useMemo(() => layoutGraph(graph, metrics), [graph, metrics]);
  const { width, height, nodes, wires, next, between } = layout;
  const view = useGraphView(
    layout,
    nodes.find(({ id }) => id === selected),
    graph.at(-1)?.id,
  );
  const { panelRef, viewRef, graphRef, onScroll, toLastStep } = view;
  const { carried, handlers } = useGraphDrag(view, layout, metrics, graph);
  useRenameKey();

  return (
    <section
      ref={panelRef}
      aria-label={t("panel.steps")}
      className={`bg-surface flex ${viewClass(isPanel)}`}
    >
      <StepMenu nodes={nodes}>
        <div
          ref={viewRef}
          className={`min-h-0 min-w-0 flex-1 touch-pan-x touch-pan-y select-none overflow-auto overscroll-contain motion-safe:scroll-smooth [-webkit-touch-callout:none] [scrollbar-width:none] ${
            isPanel ? "[container-type:size]" : "[container-type:inline-size]"
          } ${carried ? "cursor-grabbing **:cursor-grabbing" : "cursor-grab active:cursor-grabbing"}`}
          onScroll={onScroll}
          onDoubleClick={({ target }) => {
            // On a step it is to give that another name.
            const isOnStep =
              target instanceof Element &&
              target.closest(`button, [${NodeAttribute}]`) !== null;
            if (!isOnStep) toLastStep();
          }}
          {...handlers}
        >
          <div className={`w-max overflow-clip ${roomClass(isPanel)}`}>
            <div
              ref={graphRef}
              className="group/graph relative"
              style={{ width, height }}
            >
              <GraphWires wires={wires} width={width} height={height} />
              <GraphNodes
                nodes={nodes}
                label={t("graph")}
                selected={selected}
                carried={carried}
                moving={carried ? placesOf(graph, carried.id) : []}
              />
              {!isSmall &&
                between.map((place) => (
                  <InsertStep key={place.after} {...place} />
                ))}
              <div
                className="border-border absolute border border-dashed"
                style={styleOf(next)}
              >
                <AddStep />
              </div>
              {carried?.slot && <SlotMark slot={carried.slot} />}
            </div>
          </div>
        </div>
      </StepMenu>
      {/* A panel has it beside its title. */}
      {!isPanel && (
        <div className="border-border flex shrink-0 items-center border-l p-1">
          <Explain id="steps" name={t("panel.steps")} />
        </div>
      )}
    </section>
  );
}

/** Where the step goes when it is let go. */
function SlotMark({ slot }: { slot: Slot }) {
  return (
    <div
      data-graph-slot
      className="bg-accent-bg pointer-events-none absolute z-20"
      style={styleOf(slot)}
    />
  );
}
