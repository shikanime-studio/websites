import type {
  Layer,
  Split as SplitStep,
  Step,
} from "../../lib/edits/edit-graph";
import type { Choice, StepChoice } from "./StepNode";
import { useAtomSet } from "@effect/atom-react";
import { StudioEditableMark } from "@shikanime-studio/design";
import { Split } from "lucide-react";
import { memo } from "react";
import { useScopeHint } from "../../hooks/masks/useScopeHint";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { isMasked, isSplit } from "../../lib/edits/edit-graph";
import { editActionAtom, PhotoNodeId } from "../../lib/edits/edits-atoms";
import { isCropStep } from "../../lib/edits/photo-parts";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { MaskThumb } from "../masks/MaskThumb";
import { AddStep } from "./AddStep";
import { PhotoNode } from "./PhotoNode";
import { StepBin } from "./StepBin";
import { StepNode } from "./StepNode";

interface GraphNodeProps {
  readonly id: string;
  /** None for the photo, and for a branch without a step. */
  readonly step: Step | undefined;
  readonly isSelected: boolean;
}

/** All that a node says of its step, which is not what the step does. */
function saidOf({ id, step }: GraphNodeProps): readonly unknown[] {
  if (!step) return [id];
  const { name, visible } = step;
  return isSplit(step)
    ? [id, name, visible, step.blend]
    : [id, name, visible, step.mask, step.range];
}

function isSame(before: GraphNodeProps, after: GraphNodeProps): boolean {
  const [was, now] = [saidOf(before), saidOf(after)];
  return (
    before.isSelected === after.isSelected &&
    was.length === now.length &&
    was.every((said, index) => said === now[index])
  );
}

/**
 * One place in the graph, to choose. The photo itself is no step: it is only
 * looked at. A slider that is dragged changes the graph many times, and draws
 * none of them anew.
 */
export const GraphNode = memo(({ id, step, isSelected }: GraphNodeProps) => {
  const dispatch = useAtomSet(editActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const choice = {
    isSelected,
    onChoose: () => dispatch({ _tag: "select", id }),
  };
  if (id === PhotoNodeId) return <PhotoNode id={id} isSelected={isSelected} />;
  if (!step) return <BranchNode {...choice} id={id} />;
  if (isSplit(step)) {
    return (
      <SplitNode
        {...choice}
        split={step}
        onShow={(visible) =>
          dispatch({ _tag: "patchSplit", id, patch: { visible } })
        }
      />
    );
  }
  return (
    <LayerNode
      {...choice}
      layer={step}
      onChoose={() => {
        choice.onChoose();
        // Its sides are pulled at on the photo.
        if (isCropStep(step)) holdFrameTool("crop");
      }}
      onShow={(visible) =>
        dispatch({ _tag: "patchLayer", id, patch: { visible } })
      }
    />
  );
}, isSame);

/** A branch without a step. What its menu adds fills it. */
function BranchNode({ id, ...choice }: Choice & { id: string }) {
  const { isSelected } = choice;
  return (
    <div
      className={`flex h-full items-center border border-dashed ${
        isSelected ? "border-accent-bg" : "border-border"
      }`}
    >
      <AddStep branch={{ id, ...choice }} />
      <StepBin isShown={isSelected} />
    </div>
  );
}

function LayerNode({ layer, ...choice }: StepChoice & { layer: Layer }) {
  const { step } = useEditWords();
  const name = step(layer.name);
  const hint = useScopeHint(layer.id);
  return (
    <StepNode
      {...choice}
      id={layer.id}
      label={name}
      mark={
        isMasked(layer) && <MaskThumb mask={layer.mask} range={layer.range} />
      }
      name={name}
      visible={layer.visible}
      hint={hint}
    >
      <span className="max-w-56 truncate">
        <StudioEditableMark>{name}</StudioEditableMark>
      </span>
    </StepNode>
  );
}

function SplitNode({ split, ...choice }: StepChoice & { split: SplitStep }) {
  const t = useWords();
  const { step } = useEditWords();
  const name = step(split.name);
  const blend = t(`blend.${split.blend}`);
  return (
    <StepNode
      {...choice}
      id={split.id}
      label={t("change.at", { step: name, change: blend })}
      name={name}
      mark={<Split aria-hidden className="h-6 w-6 bg-black text-white" />}
      visible={split.visible}
    >
      <span className="studio-label truncate">{blend}</span>
    </StepNode>
  );
}
