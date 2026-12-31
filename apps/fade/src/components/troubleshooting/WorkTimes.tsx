import { durationPlace } from "../../lib/troubleshooting/graphs";

/** Each time that it was done, from quick to slow, and what is usual. */
export function WorkTimes({
  took,
  median,
}: {
  took: readonly number[];
  median: number;
}) {
  const at = (millis: number) => `${durationPlace(millis) * 100}%`;
  return (
    <svg aria-hidden className="h-3 w-full overflow-visible">
      <line
        className="stroke-(--color-border)"
        x1="0"
        x2="100%"
        y1="50%"
        y2="50%"
      />
      {Array.from(new Set(took.map(Math.round)), (millis) => (
        <line
          key={millis}
          className="stroke-(--color-text-secondary)"
          opacity={0.5}
          strokeWidth={2}
          x1={at(millis)}
          x2={at(millis)}
          y1="15%"
          y2="85%"
        />
      ))}
      <circle
        className="fill-(--color-text-primary) stroke-(--color-background-surface)"
        cx={at(median)}
        cy="50%"
        r={4}
        strokeWidth={2}
      />
    </svg>
  );
}
