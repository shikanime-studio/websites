interface BarsProps {
  /** Paths in a box of 100 by 100, which takes the shape of its place. */
  usual: string;
  /** What someone should look at. */
  bad: string;
  /** What the picture says, for who does not see it. */
  label: string;
  /** Lines behind the bars, from the top, from 0 to 100. */
  lines: readonly number[];
}

/** Bars in the ink of the page, and orange where something is wrong. */
export function Bars({ usual, bad, label, lines }: BarsProps) {
  return (
    <svg
      aria-label={label}
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      role="img"
      viewBox="0 0 100 100"
    >
      <path
        className="stroke-(--color-border)"
        d={lines.map((y) => `M0,${y}H100`).join("")}
        vectorEffect="non-scaling-stroke"
      />
      <path className="fill-(--color-text-primary)" d={usual} />
      <path className="fill-accent-bg" d={bad} data-bad />
    </svg>
  );
}
