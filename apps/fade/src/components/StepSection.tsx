import type { ColorRange, Mask } from "@shikanime-studio/images";
import type { Layer, Split } from "../lib/edit-graph";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { BlendModes } from "@shikanime-studio/images";
import { GitBranchPlus } from "lucide-react";
import { useIsPhone } from "../hooks/useIsPhone";
import { brushAtom } from "../lib/brush-atoms";
import { GlobalLayerId } from "../lib/edits";
import {
  activeEditsAtom,
  editActionAtom,
  isMaskShownAtom,
  selectedNodeAtom,
} from "../lib/edits-atoms";
import { BlendLabels } from "./blend-labels";
import { CollapsibleSection } from "./CollapsibleSection";
import { toolIcon } from "./icons";
import { RangeControls } from "./RangeControls";
import { Slider } from "./Slider";

/** How the step chosen in the graph goes into the photo, whatever it changes. */
export function StepSection() {
  const active = useAtomValue(activeEditsAtom);
  const node = useAtomValue(selectedNodeAtom);
  if (!active) return null;

  return (
    <CollapsibleSection
      title={`Step: ${"steps" in node ? "Empty branch" : node.name}`}
      id="sidebarSectionCollapsedStep"
      icon={toolIcon("step")}
    >
      <div className="flex flex-col gap-4">
        {"steps" in node ? (
          <Text type="supporting">
            This branch is the photo as it was before the split. Add an overlay
            to change it.
          </Text>
        ) : "branches" in node ? (
          <SplitControls split={node} />
        ) : (
          <LayerControls layer={node} />
        )}
      </div>
    </CollapsibleSection>
  );
}

function OpacitySlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (opacity: number) => void;
}) {
  return (
    <Slider
      label="Opacity"
      value={value}
      min={0}
      max={1}
      step={0.01}
      onChange={onChange}
    />
  );
}

function LayerControls({ layer }: { layer: Layer }) {
  const dispatch = useAtomSet(editActionAtom);
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  const { id, mask, opacity, range } = layer;
  const change = (patch: {
    opacity?: number;
    mask?: Mask;
    range?: ColorRange | null;
  }) =>
    dispatch({ _tag: "patchLayer", id, patch });
  return (
    <>
      <OpacitySlider
        value={opacity}
        onChange={(value) => change({ opacity: value })}
      />
      <MaskControls mask={mask} onChange={(value) => change({ mask: value })} />
      {id !== GlobalLayerId && (
        <RangeControls
          range={range}
          onChange={(value) => change({ range: value })}
        />
      )}
      {(mask.kind !== "all" || range) && (
        <Switch label="Show mask" value={isShown} onChange={setIsShown} />
      )}
    </>
  );
}

function SplitControls({ split }: { split: Split }) {
  const dispatch = useAtomSet(editActionAtom);
  const { id, blend, opacity } = split;
  return (
    <>
      <Selector
        label="Blend"
        size="sm"
        options={BlendModes.map((value) => ({
          value,
          label: BlendLabels[value].name,
        }))}
        value={blend}
        onChange={(value) => {
          const mode = BlendModes.find((one) => one === value);
          if (mode) dispatch({ _tag: "patchSplit", id, patch: { blend: mode } });
        }}
      />
      <Text type="supporting">{BlendLabels[blend].hint}</Text>
      <OpacitySlider
        value={opacity}
        onChange={(value) =>
          dispatch({ _tag: "patchSplit", id, patch: { opacity: value } })
        }
      />
      <Button
        icon={<GitBranchPlus className="h-4 w-4" />}
        label="Add branch"
        size="sm"
        variant="secondary"
        onClick={() => dispatch({ _tag: "addBranch", split: id })}
      />
    </>
  );
}

/** How the next stroke over the photo paints. */
function BrushControls() {
  const [brush, setBrush] = useAtom(brushAtom);
  const isPhone = useIsPhone();
  return (
    <>
      <Slider
        label="Brush size"
        min={0.005}
        max={0.3}
        step={0.005}
        value={brush.size}
        onChange={(size) => setBrush({ ...brush, size })}
      />
      <Slider
        label="Brush softness"
        min={0}
        max={1}
        step={0.01}
        value={brush.softness}
        onChange={(softness) => setBrush({ ...brush, softness })}
      />
      <Switch
        label="Erase"
        value={brush.erase}
        onChange={(erase) => setBrush({ ...brush, erase })}
      />
      <Text type="supporting">
        Drag over the photo to paint.{!isPhone && " Hold Alt to erase."}
      </Text>
    </>
  );
}

function MaskControls({
  mask,
  onChange,
}: {
  mask: Mask;
  onChange: (mask: Mask) => void;
}) {
  if (mask.kind === "all") return null;
  const unit = { min: 0, max: 1, step: 0.01 };

  return (
    <>
      {mask.kind === "brush" && <BrushControls />}
      {mask.kind === "linear" && (
        <>
          <Slider
            label="Angle"
            min={-180}
            max={180}
            step={1}
            value={mask.angle}
            onChange={(angle) => onChange({ ...mask, angle })}
          />
          <Slider
            {...unit}
            label="Position"
            value={mask.position}
            onChange={(position) => onChange({ ...mask, position })}
          />
        </>
      )}
      {mask.kind === "radial" && (
        <>
          <Slider
            {...unit}
            label="Center X"
            value={mask.x}
            onChange={(x) => onChange({ ...mask, x })}
          />
          <Slider
            {...unit}
            label="Center Y"
            value={mask.y}
            onChange={(y) => onChange({ ...mask, y })}
          />
          <Slider
            {...unit}
            label="Size"
            value={mask.size}
            onChange={(size) => onChange({ ...mask, size })}
          />
        </>
      )}
      {mask.kind !== "brush" && (
      <Slider
        {...unit}
        label="Softness"
        value={mask.softness}
        onChange={(softness) => onChange({ ...mask, softness })}
      />
      )}
      <Switch
        label="Invert mask"
        value={mask.inverted}
        onChange={(inverted) => onChange({ ...mask, inverted })}
      />
    </>
  );
}
