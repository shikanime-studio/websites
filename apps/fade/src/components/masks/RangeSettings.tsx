import type { ColorRange } from "@shikanime-studio/images";
import { Switch } from "@astryxdesign/core/Switch";
import { useWords } from "../../i18n/messages";
import {
  brightnessStops,
  hueStops,
  saturationStops,
} from "../../lib/masks/range-stops";
import { Slider } from "../controls/Slider";
import { PickButtons } from "./PickButtons";
import { RangeBounds } from "./RangeBounds";
import { RangeStrip } from "./RangeStrip";

const unit = { min: 0, max: 1, step: 0.01 };

/** The colors of a range, one after the other. */
export function RangeSettings({
  range,
  onChange,
}: {
  range: ColorRange;
  onChange: (range: ColorRange) => void;
}) {
  const t = useWords();
  const patch = (change: Partial<ColorRange>) =>
    onChange({ ...range, ...change });
  return (
    <>
      <PickButtons />
      <RangeStrip label={t("range.hues")} stops={hueStops(range)} />
      <Slider
        {...unit}
        label={t("range.hue")}
        value={range.hue}
        onChange={(hue) => patch({ hue })}
      />
      <Slider
        {...unit}
        label={t("range.hueWidth")}
        value={range.hueWidth}
        onChange={(hueWidth) => patch({ hueWidth })}
      />
      <RangeBounds
        labels={{
          strip: t("range.saturations"),
          low: t("range.saturationLow"),
          high: t("range.saturationHigh"),
        }}
        stops={saturationStops(range)}
        low={range.saturationLow}
        high={range.saturationHigh}
        onChange={(saturationLow, saturationHigh) =>
          patch({ saturationLow, saturationHigh })
        }
      />
      <RangeBounds
        labels={{
          strip: t("range.brightnesses"),
          low: t("range.brightnessLow"),
          high: t("range.brightnessHigh"),
        }}
        stops={brightnessStops(range)}
        low={range.brightnessLow}
        high={range.brightnessHigh}
        onChange={(brightnessLow, brightnessHigh) =>
          patch({ brightnessLow, brightnessHigh })
        }
      />
      <Slider
        {...unit}
        label={t("range.softness")}
        value={range.softness}
        onChange={(softness) => patch({ softness })}
      />
      <Switch
        label={t("range.invert")}
        value={range.inverted}
        onChange={(inverted) => patch({ inverted })}
      />
    </>
  );
}
