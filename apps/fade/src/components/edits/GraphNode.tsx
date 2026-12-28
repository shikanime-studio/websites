import type { ReactNode } from "react";
import type { Layer, Split as SplitStep } from "../../lib/edits/edit-graph";
import type { PlacedNode } from "../../lib/edits/graph-layout";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet } from "@effect/atom-react";
import { Eye, EyeOff, Image, Split } from "lucide-react";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { MaskThumb } from "../masks/MaskThumb";

/** One place in the graph. All but the photo itself can be chosen. */
export function GraphNode({
  node,
  isSelected,
}: {
  node: PlacedNode;
  isSelected: boolean;
}) {
  const dispatch = useAtomSet(editActionAtom);
  const { id } = node;
  const choice = {
    isSelected,
    onChoose: () => dispatch({ _tag: "select", id }),
  };
  switch (node.kind) {
    case "photo":
      return <PhotoNode />;
    case "branch":
      return <BranchNode {...choice} />;
    case "layer":
      return (
        <LayerNode
          {...choice}
          layer={node.layer}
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
}

interface Choice {
  readonly isSelected: boolean;
  readonly onChoose: () => void;
}

interface StepChoice extends Choice {
  readonly onShow: (visible: boolean) => void;
}

function PhotoNode() {
  const t = useWords();
  return (
    <div className="border-border studio-label flex h-full items-center justify-center gap-2 border">
      <Image aria-hidden className="h-4 w-4" />
      {t("photos.view")}
    </div>
  );
}

/** A branch without a step. */
function BranchNode({ isSelected, onChoose }: Choice) {
  const t = useWords();
  return (
    <button
      type="button"
      aria-label={t("step.emptyBranch")}
      aria-pressed={isSelected}
      className={`studio-label h-full w-full cursor-pointer border border-dashed ${
        isSelected ? "border-accent-bg" : "border-border"
      }`}
      onClick={onChoose}
    >
      {t("step.empty")}
    </button>
  );
}

function LayerNode({ layer, ...choice }: StepChoice & { layer: Layer }) {
  const { step } = useEditWords();
  const name = step(layer.name);
  return (
    <StepNode {...choice} label={name} name={name} visible={layer.visible}>
      <MaskThumb mask={layer.mask} range={layer.range} />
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
      label={t("change.at", { step: name, change: blend })}
      name={name}
      visible={split.visible}
    >
      <Split aria-hidden className="h-4 w-4 shrink-0" />
      <span className="studio-label truncate">{blend}</span>
    </StepNode>
  );
}

/** A step to choose, with an eye to leave it out of the picture. */
function StepNode({
  label,
  name,
  visible,
  isSelected,
  onChoose,
  onShow,
  children,
}: StepChoice & {
  label: string;
  name: string;
  visible: boolean;
  children: ReactNode;
}) {
  const t = useWords();
  const EyeIcon = visible ? Eye : EyeOff;
  return (
    <div
      className={`bg-card flex h-full items-center border ${
        isSelected ? "border-accent-bg" : "border-border"
      } ${visible ? "" : "opacity-50"}`}
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={isSelected}
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-2 text-primary px-2 text-left text-sm"
        onClick={onChoose}
      >
        {children}
      </button>
      <IconButton
        icon={<EyeIcon className="h-4 w-4" />}
        label={t(visible ? "step.hide" : "step.show", { name })}
        size="sm"
        variant="ghost"
        onClick={() => onShow(!visible)}
      />
    </div>
  );
}
