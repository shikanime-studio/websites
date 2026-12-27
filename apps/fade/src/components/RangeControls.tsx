import type { ColorRange, Rgb } from "@shikanime-studio/images";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { everyColor, hueRgb, rangeWeight } from "@shikanime-studio/images";
import { Pipette, Plus } from "lucide-react";
import { useIsPhone } from "../hooks/useIsPhone";
import { pickModeAtom } from "../lib/edits-atoms";
import { Slider } from "./Slider";

interface Stop {
  readonly color: Rgb;
  /** How much of it the range takes. */
  readonly weight: number;
}

const Places = Array.from({ length: 49 }, (_, i) => i / 48);
const grayOf = (level: number): Rgb => [level, level, level];

/** Only what limits the hue: the strips below show the rest. */
const hueStops = (range: ColorRange): Stop[] =>
  Places.map((place) => {
    const { hue, hueWidth, softness, inverted } = range;
    const hues = { ...everyColor, hue, hueWidth, softness, inverted };
    const color = hueRgb(place);
    return { color, weight: rangeWeight(hues, color) };
  });

const saturationStops = (range: ColorRange): Stop[] => {
  const { saturationLow, saturationHigh, softness, inverted } = range;
  const only = { ...everyColor, saturationLow, saturationHigh, softness, inverted };
  const pure = hueRgb(range.hue);
  return Places.map((place) => {
    const part = (channel: number) => 0.5 + (channel - 0.5) * place;
    const color: Rgb = [part(pure[0]), part(pure[1]), part(pure[2])];
    return { color, weight: rangeWeight(only, color) };
  });
};

const brightnessStops = (range: ColorRange): Stop[] => {
  const { brightnessLow, brightnessHigh, softness, inverted } = range;
  const only = { ...everyColor, brightnessLow, brightnessHigh, softness, inverted };
  return Places.map((place) => {
    const color = grayOf(place);
    return { color, weight: rangeWeight(only, color) };
  });
};

/** Which colors of the photo a step is for. */
export function RangeControls({
  range,
  onChange,
}: {
  range: ColorRange | undefined;
  onChange: (range: ColorRange | null) => void;
}) {
  const setMode = useAtomSet(pickModeAtom);
  return (
    <>
      <Switch
        label="Only a color range"
        value={range !== undefined}
        onChange={(isOn) => {
          onChange(isOn ? everyColor : null);
          setMode(isOn ? "replace" : null);
        }}
      />
      {range && <RangeSettings range={range} onChange={onChange} />}
    </>
  );
}

function PickHint() {
  const isPhone = useIsPhone();
  return (
    <Text type="supporting">
      Click a color in the photo, or drag over several.
      {!isPhone && " Hold Shift to add to the range."}
    </Text>
  );
}

const unit = { min: 0, max: 1, step: 0.01 };

function RangeSettings({
  range,
  onChange,
}: {
  range: ColorRange;
  onChange: (range: ColorRange) => void;
}) {
  const [mode, setMode] = useAtom(pickModeAtom);
  const patch = (change: Partial<ColorRange>) =>
    onChange({ ...range, ...change });
  const { saturationLow, saturationHigh, brightnessLow, brightnessHigh } = range;
  return (
    <>
      <div className="flex gap-2">
        <ToggleButton
          icon={<Pipette className="h-4 w-4" />}
          isPressed={mode === "replace"}
          label="Pick"
          size="sm"
          onPressedChange={(isOn) => setMode(isOn ? "replace" : null)}
        />
        <ToggleButton
          icon={<Plus className="h-4 w-4" />}
          isPressed={mode === "add"}
          label="Add"
          size="sm"
          onPressedChange={(isOn) => setMode(isOn ? "add" : null)}
        />
      </div>
      {mode && <PickHint />}
      <RangeStrip label="Hues in the range" stops={hueStops(range)} />
      <Slider
        {...unit}
        label="Range hue"
        value={range.hue}
        onChange={(hue) => patch({ hue })}
      />
      <Slider
        {...unit}
        label="Hue width"
        value={range.hueWidth}
        onChange={(hueWidth) => patch({ hueWidth })}
      />
      <RangeStrip label="Saturation in the range" stops={saturationStops(range)} />
      <Slider
        {...unit}
        label="Lowest saturation"
        value={saturationLow}
        onChange={(low) =>
          patch({ saturationLow: low, saturationHigh: Math.max(low, saturationHigh) })
        }
      />
      <Slider
        {...unit}
        label="Highest saturation"
        value={saturationHigh}
        onChange={(high) =>
          patch({ saturationHigh: high, saturationLow: Math.min(high, saturationLow) })
        }
      />
      <RangeStrip label="Brightness in the range" stops={brightnessStops(range)} />
      <Slider
        {...unit}
        label="Lowest brightness"
        value={brightnessLow}
        onChange={(low) =>
          patch({ brightnessLow: low, brightnessHigh: Math.max(low, brightnessHigh) })
        }
      />
      <Slider
        {...unit}
        label="Highest brightness"
        value={brightnessHigh}
        onChange={(high) =>
          patch({ brightnessHigh: high, brightnessLow: Math.min(high, brightnessLow) })
        }
      />
      <Slider
        {...unit}
        label="Range softness"
        value={range.softness}
        onChange={(softness) => patch({ softness })}
      />
      <Switch
        label="Invert range"
        value={range.inverted}
        onChange={(inverted) => patch({ inverted })}
      />
    </>
  );
}

/** All there is above, and what the range takes of it below. */
function RangeStrip({
  label,
  stops,
}: {
  label: string;
  stops: readonly Stop[];
}) {
  const gradient = (alphaOf: (stop: Stop) => number) =>
    `linear-gradient(90deg, ${stops
      .map((stop) => {
        const color = stop.color.map((v) => Math.round(v * 255)).join(" ");
        return `rgb(${color} / ${alphaOf(stop).toFixed(3)})`;
      })
      .join(", ")})`;
  return (
    <div role="img" aria-label={label} className="border-border border">
      <div className="h-1.5" style={{ background: gradient(() => 1) }} />
      <div
        className="h-4"
        style={{ background: gradient(({ weight }) => weight) }}
      />
    </div>
  );
}
