import type { Layer, Split as SplitStep } from "../../lib/edits/edit-graph";
import type { PlacedNode } from "../../lib/edits/graph-layout";
import type { Choice, StepChoice } from "./StepNode";
import { useAtomSet } from "@effect/atom-react";
import { Split } from "lucide-react";
import { memo } from "react";
import { useScopeHint } from "../../hooks/masks/useScopeHint";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { isMasked } from "../../lib/edits/edit-graph";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { isCropStep } from "../../lib/edits/photo-parts";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { MaskThumb } from "../masks/MaskThumb";
import { PhotoNode } from "./PhotoNode";
import { StepMore } from "./StepMore";
import { StepNode } from "./StepNode";

interface GraphNodeProps {
  readonly node: PlacedNode;
  readonly isSelected: boolean;
}

/** All that a node says of its step, which is not what the step does. */
function saidOf(node: PlacedNode): readonly unknown[] {
  const { kind, id } = node;
  switch (node.kind) {
    case "layer": {
      const { name, visible, mask, range } = node.layer;
      return [kind, id, name, visible, mask, range];
    }
    case "split": {
      const { name, visible, blend } = node.split;
      return [kind, id, name, visible, blend];
    }
    default:
      return [kind, id];
  }
}

function isSame(before: GraphNodeProps, after: GraphNodeProps): boolean {
  const now = saidOf(after.node);
  return (
    before.isSelected === after.isSelected &&
    saidOf(before.node).every((said, index) => said === now[index])
  );
}

/**
 * One place in the graph, to choose. The photo itself is no step: it is only
 * looked at. A slider that is dragged changes the graph many times, and draws
 * none of them anew.
 */
export const GraphNode = memo(({ node, isSelected }: GraphNodeProps) => {
  const dispatch = useAtomSet(editActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const { id } = node;
  const choice = {
    isSelected,
    onChoose: () => dispatch({ _tag: "select", id }),
  };
  switch (node.kind) {
    case "photo":
      return <PhotoNode id={id} isSelected={isSelected} />;
    case "branch":
      return <BranchNode {...choice} />;
    case "layer":
      return (
        <LayerNode
          {...choice}
          layer={node.layer}
          onChoose={() => {
            choice.onChoose();
            // Its sides are pulled at on the photo.
            if (isCropStep(node.layer)) holdFrameTool("crop");
          }}
          onShow={(visible) =>
            dispatch({ _tag: "patchLayer", id, patch: { visible } })
          }
        />
      );
    case "split":
      return (
        <SplitNode
          {...choice}
          split={node.split}
          onShow={(visible) =>
            dispatch({ _tag: "patchSplit", id, patch: { visible } })
          }
        />
      );
  }
}, isSame);

/** A branch without a step. */
function BranchNode({ isSelected, onChoose }: Choice) {
  const t = useWords();
  return (
    <div
      className={`flex h-full items-center border border-dashed ${
        isSelected ? "border-accent-bg" : "border-border"
      }`}
    >
      <button
        type="button"
        aria-label={t("step.emptyBranch")}
        aria-pressed={isSelected}
        className="studio-label h-full min-w-0 flex-1 cursor-pointer"
        onClick={onChoose}
      >
        {t("step.empty")}
      </button>
      {isSelected && <StepMore />}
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
      <span className="truncate">{name}</span>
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
      mark={<Split aria-hidden className="h-6 w-6 bg-black" />}
      visible={split.visible}
    >
      <span className="studio-label truncate">{blend}</span>
    </StepNode>
  );
}
