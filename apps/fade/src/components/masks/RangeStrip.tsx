import type { Stop } from "../../lib/masks/range-stops";
import { gradientOf } from "../../lib/masks/range-stops";

/** All there is above, and what the range takes of it below. */
export function RangeStrip({
  label,
  stops,
}: {
  label: string;
  stops: readonly Stop[];
}) {
  return (
    <div role="img" aria-label={label} className="border-border border">
      <div
        className="h-1.5"
        style={{ background: gradientOf(stops, () => 1) }}
      />
      <div
        className="h-4"
        style={{ background: gradientOf(stops, ({ weight }) => weight) }}
      />
    </div>
  );
}
