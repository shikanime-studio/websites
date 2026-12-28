import type { ColorRange, Mask } from "@shikanime-studio/images";
import type { Layer, Split } from "../../lib/edits/edit-graph";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { BlendModes } from "@shikanime-studio/images";
import { GitBranchPlus } from "lucide-react";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useEditWords } from "../../i18n/edit-words";
import { useWords } from "../../i18n/messages";
import { GlobalLayerId } from "../../lib/edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  isMaskShownAtom,
  selectedNodeAtom,
} from "../../lib/edits/edits-atoms";
import { toolIcon } from "../../lib/icons";
import { brushAtom } from "../../lib/masks/brush-atoms";
import { CollapsibleSection } from "../CollapsibleSection";
import { RangeControls } from "../masks/RangeControls";
import { PeopleControls } from "../people/PeopleControls";
import { Slider } from "../Slider";

/** How the step chosen in the graph goes into the photo, whatever it changes. */
export function StepSection() {
  const t = useWords();
  const { step } = useEditWords();
  const active = useAtomValue(activeEditsAtom);
  const node = useAtomValue(selectedNodeAtom);
  if (!active) return null;

  return (
    <CollapsibleSection
      title={t("step.title", {
        name: "steps" in node ? t("step.emptyBranch") : step(node.name),
      })}
      id="sidebarSectionCollapsedStep"
      icon={toolIcon("step")}
    >
      <div className="flex flex-col gap-3 max-md:portrait:gap-4">
        {"steps" in node ? (
          <Text type="supporting">{t("step.emptyHint")}</Text>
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
  const t = useWords();
  return (
    <Slider
      label={t("step.opacity")}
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
  const t = useWords();
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  const { id, mask, opacity, range } = layer;
  const change = (patch: {
    opacity?: number;
    mask?: Mask;
    range?: ColorRange | null;
  }) => dispatch({ _tag: "patchLayer", id, patch });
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
        <Switch
          label={t("step.showMask")}
          value={isShown}
          onChange={setIsShown}
        />
      )}
    </>
  );
}

function SplitControls({ split }: { split: Split }) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const { id, blend, opacity } = split;
  return (
    <>
      <Selector
        label={t("step.blend")}
        size="sm"
        options={BlendModes.map((value) => ({
          value,
          label: t(`blend.${value}`),
        }))}
        value={blend}
        onChange={(value) => {
          const mode = BlendModes.find((one) => one === value);
          if (mode)
            dispatch({ _tag: "patchSplit", id, patch: { blend: mode } });
        }}
      />
      <Text type="supporting">{t(`blend.${blend}.hint`)}</Text>
      <OpacitySlider
        value={opacity}
        onChange={(value) =>
          dispatch({ _tag: "patchSplit", id, patch: { opacity: value } })
        }
      />
      <Button
        icon={<GitBranchPlus className="h-4 w-4" />}
        label={t("step.addBranch")}
        size="sm"
        variant="secondary"
        onClick={() => dispatch({ _tag: "addBranch", split: id })}
      />
    </>
  );
}

/** How the next stroke over the photo paints. */
function BrushControls() {
  const t = useWords();
  const [brush, setBrush] = useAtom(brushAtom);
  const isPhone = useIsPhone();
  return (
    <>
      <Slider
        label={t("step.brushSize")}
        min={0.005}
        max={0.3}
        step={0.005}
        value={brush.size}
        onChange={(size) => setBrush({ ...brush, size })}
      />
      <Slider
        label={t("step.brushSoftness")}
        min={0}
        max={1}
        step={0.01}
        value={brush.softness}
        onChange={(softness) => setBrush({ ...brush, softness })}
      />
      <Switch
        label={t("step.erase")}
        value={brush.erase}
        onChange={(erase) => setBrush({ ...brush, erase })}
      />
      <Text type="supporting">
        {t(isPhone ? "step.paintPhone" : "step.paint")}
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
  const t = useWords();
  if (mask.kind === "all") return null;
  const unit = { min: 0, max: 1, step: 0.01 };

  return (
    <>
      {mask.kind === "brush" && <BrushControls />}
      {mask.kind === "people" && (
        <PeopleControls mask={mask} onChange={onChange} />
      )}
      {mask.kind === "linear" && (
        <>
          <Slider
            label={t("step.angle")}
            min={-180}
            max={180}
            step={1}
            value={mask.angle}
            onChange={(angle) => onChange({ ...mask, angle })}
          />
          <Slider
            {...unit}
            label={t("step.position")}
            value={mask.position}
            onChange={(position) => onChange({ ...mask, position })}
          />
        </>
      )}
      {mask.kind === "radial" && (
        <>
          <Slider
            {...unit}
            label={t("step.centerX")}
            value={mask.x}
            onChange={(x) => onChange({ ...mask, x })}
          />
          <Slider
            {...unit}
            label={t("step.centerY")}
            value={mask.y}
            onChange={(y) => onChange({ ...mask, y })}
          />
          <Slider
            {...unit}
            label={t("step.size")}
            value={mask.size}
            onChange={(size) => onChange({ ...mask, size })}
          />
        </>
      )}
      {(mask.kind === "linear" || mask.kind === "radial") && (
        <Slider
          {...unit}
          label={t("step.softness")}
          value={mask.softness}
          onChange={(softness) => onChange({ ...mask, softness })}
        />
      )}
      <Switch
        label={t("step.invert")}
        value={mask.inverted}
        onChange={(inverted) => onChange({ ...mask, inverted })}
      />
    </>
  );
}
