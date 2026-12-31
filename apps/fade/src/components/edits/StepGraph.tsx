import type { GraphMetrics } from "@shikanime-studio/design/graph";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioGraph } from "@shikanime-studio/design/graph";
import { useMemo } from "react";
import { useRenameKey } from "../../hooks/edits/useRenameKey";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { stepsIn } from "../../lib/edits/edit-graph";
import { GlobalLayerId } from "../../lib/edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  PhotoNodeId,
  selectedNodeAtom,
  shownUpToAtom,
  stackAtom,
} from "../../lib/edits/edits-atoms";
import { Explain } from "../controls/Explain";
import { AddStep } from "./AddStep";
import { GraphNode } from "./GraphNode";
import { InsertStep } from "./InsertStep";
import { StepMenu } from "./StepMenu";

/** Two branches fit in the panel as it starts. */
const Wide: GraphMetrics = {
  node: { width: 208, height: 44 },
  joint: { width: 152, height: 44 },
  next: { width: 152, height: 44 },
  gap: { x: 32, y: 6 },
};

/** Every button in it is as large as a finger. */
const Small: GraphMetrics = {
  node: { width: 216, height: 44 },
  joint: { width: 144, height: 44 },
  next: { width: 44, height: 44 },
  gap: { x: 24, y: 8 },
};

/** The global overlay is for the whole photo, before anything else. */
const isFixed = (id: string) => id === GlobalLayerId;

/**
 * The steps of the edit, from the photo on the left to the picture on the
 * right, and after the last a place for the next one. What is chosen here is what
 * the tools change.
 */
export function StepGraph({ isPanel = false }: { isPanel?: boolean }) {
  const t = useWords();
  const isSmall = useIsSmall();
  const dispatch = useAtomSet(editActionAtom);
  const graph = useAtomValue(stackAtom);
  const { id: chosen } = useAtomValue(selectedNodeAtom);
  const isRaw = useAtomValue(shownUpToAtom) === PhotoNodeId;
  const selected = isRaw ? PhotoNodeId : chosen;
  const steps = useMemo(
    () => new Map(stepsIn(graph).map((step) => [step.id, step])),
    [graph],
  );
  useRenameKey();

  return (
    <StudioGraph
      title={t("panel.steps")}
      label={t("graph")}
      graph={graph}
      start={PhotoNodeId}
      chosen={selected}
      metrics={isSmall ? Small : Wide}
      room={isPanel ? "panel" : "bar"}
      subject={useAtomValue(activeEditsAtom)?.key}
      isFixed={isFixed}
      onMove={(id, after) => dispatch({ _tag: "moveStep", id, after })}
      onChoose={(id) => dispatch({ _tag: "select", id })}
      renderNode={(id) => (
        <GraphNode id={id} step={steps.get(id)} isSelected={id === selected} />
      )}
      renderNext={() => <AddStep />}
      renderInsert={
        isSmall ? undefined : (after) => <InsertStep after={after} />
      }
      renderMenu={(view) => <StepMenu>{view}</StepMenu>}
      // A panel has it beside its title.
      aside={!isPanel && <Explain id="steps" name={t("panel.steps")} />}
    />
  );
}
