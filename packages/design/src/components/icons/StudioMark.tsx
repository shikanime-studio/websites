import { cubes, cubesTransform, cubesViewBox } from "../../mark";

/** The studio's logo, in its orange, at the size of the text around it. */
export function StudioMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="studio-mark"
      height={size}
      viewBox={cubesViewBox}
      width={size}
    >
      <g transform={cubesTransform}>
        {cubes.map((cube) => (
          <path key={cube} d={cube} />
        ))}
      </g>
    </svg>
  );
}
