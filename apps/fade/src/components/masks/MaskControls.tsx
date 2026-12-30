import type { Mask } from "@shikanime-studio/images";
import { Switch } from "@astryxdesign/core/Switch";
import { useWords } from "../../i18n/messages";
import { PositionLimits, StretchLimits } from "../../lib/masks/shapes";
import { Slider } from "../controls/Slider";
import { PeopleControls } from "../people/PeopleControls";
import { BrushControls } from "./BrushControls";

const unit = { min: 0, max: 1, step: 0.01 };

interface MaskControlsProps<Kind extends Mask["kind"] = Mask["kind"]> {
  readonly mask: Extract<Mask, { kind: Kind }>;
  readonly onChange: (mask: Mask) => void;
}

/** Where in the photo a step works, unless it is everywhere. */
export function MaskControls({ mask, onChange }: MaskControlsProps) {
  const t = useWords();
  if (mask.kind === "all") return null;
  return (
    <>
      <KindControls mask={mask} onChange={onChange} />
      <Switch
        label={t("step.invert")}
        value={mask.inverted}
        onChange={(inverted) => onChange({ ...mask, inverted })}
      />
    </>
  );
}

function KindControls({ mask, onChange }: MaskControlsProps) {
  switch (mask.kind) {
    case "brush":
      return <BrushControls />;
    case "people":
      return <PeopleControls mask={mask} onChange={onChange} />;
    case "linear":
      return <LinearControls mask={mask} onChange={onChange} />;
    case "radial":
      return <RadialControls mask={mask} onChange={onChange} />;
    default:
      return null;
  }
}

function LinearControls({ mask, onChange }: MaskControlsProps<"linear">) {
  const t = useWords();
  return (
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
        {...PositionLimits}
        step={0.01}
        label={t("step.position")}
        value={mask.position}
        onChange={(position) => onChange({ ...mask, position })}
      />
      <SoftnessSlider
        value={mask.softness}
        onChange={(softness) => onChange({ ...mask, softness })}
      />
    </>
  );
}

function RadialControls({ mask, onChange }: MaskControlsProps<"radial">) {
  const t = useWords();
  return (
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
      <Slider
        {...StretchLimits}
        step={0.1}
        label={t("step.stretch")}
        value={mask.stretch ?? 1}
        onChange={(stretch) => onChange({ ...mask, stretch })}
      />
      <Slider
        label={t("step.angle")}
        min={-180}
        max={180}
        step={1}
        value={mask.angle ?? 0}
        onChange={(angle) => onChange({ ...mask, angle })}
      />
      <SoftnessSlider
        value={mask.softness}
        onChange={(softness) => onChange({ ...mask, softness })}
      />
    </>
  );
}

function SoftnessSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (softness: number) => void;
}) {
  const t = useWords();
  return (
    <Slider
      {...unit}
      label={t("step.softness")}
      value={value}
      onChange={onChange}
    />
  );
}
