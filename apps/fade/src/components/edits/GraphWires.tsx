import type { Wire } from "../../lib/edits/graph-layout";

/** The lines between the steps. */
export function GraphWires({
  wires,
  width,
  height,
}: {
  wires: readonly Wire[];
  width: number;
  height: number;
}) {
  return (
    <svg
      aria-hidden
      className="text-secondary pointer-events-none absolute"
      fill="none"
      height={height}
      stroke="currentColor"
      width={width}
    >
      {wires.map((wire) => {
        const path = pathOf(wire);
        return <path key={path} d={path} opacity={0.6} />;
      })}
    </svg>
  );
}

/** A wire leaves and arrives level, and bends in between. */
function pathOf({ from, to }: Wire): string {
  if (from.y === to.y) return `M${from.x},${from.y}H${to.x}`;
  // A long one bends at its end, clear of the steps beside it.
  const bend = Math.min(40, to.x - from.x);
  const isApart = to.x - from.x > bend;
  const [start, end] = isApart ? [to.x - bend, to.x] : [from.x, to.x];
  const middle = (start + end) / 2;
  return `M${from.x},${from.y}H${start}C${middle},${from.y} ${middle},${to.y} ${end},${to.y}`;
}
