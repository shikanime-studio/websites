import type { Stop } from "../../lib/masks/range-stops";
import { Slider } from "../controls/Slider";
import { RangeStrip } from "./RangeStrip";

interface RangeBoundsProps {
  /** Of the strip, and of the two sliders below it. */
  labels: { strip: string; low: string; high: string };
  stops: readonly Stop[];
  low: number;
  high: number;
  onChange: (low: number, high: number) => void;
}

const unit = { min: 0, max: 1, step: 0.01 };

/** From where to where the range goes. One end takes the other along. */
export function RangeBounds({
  labels,
  stops,
  low,
  high,
  onChange,
}: RangeBoundsProps) {
  return (
    <>
      <RangeStrip label={labels.strip} stops={stops} />
      <Slider
        {...unit}
        label={labels.low}
        value={low}
        onChange={(to) => onChange(to, Math.max(to, high))}
      />
      <Slider
        {...unit}
        label={labels.high}
        value={high}
        onChange={(to) => onChange(Math.min(to, low), to)}
      />
    </>
  );
}
