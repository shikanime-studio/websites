/** A cube as in the studio's logo, whose middle is at `x` and `y`. */
export function Cube({
  x,
  y,
  size,
  state = "on",
}: {
  x: number;
  y: number;
  size: number;
  /** One that is off is only an outline. */
  state?: "on" | "off";
}) {
  const wide = size * 0.866;
  const half = size / 2;
  return (
    <g
      className="cube"
      data-state={state}
      transform={`translate(${String(x)} ${String(y)})`}
    >
      <path
        className="cube__top"
        d={`M0 ${-size} L${wide} ${-half} L0 0 L${-wide} ${-half} Z`}
      />
      <path
        className="cube__left"
        d={`M${-wide} ${-half} L0 0 L0 ${size} L${-wide} ${half} Z`}
      />
      <path
        className="cube__right"
        d={`M${wide} ${-half} L0 0 L0 ${size} L${wide} ${half} Z`}
      />
    </g>
  );
}
