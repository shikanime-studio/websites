import { cubes, cubesTransform, cubesViewBox } from "../../mark";
import { markOf, markSize } from "../../marks";

/**
 * The logo of an app, or the studio's own without one, in the studio's orange,
 * at the size of the text around it.
 */
export function StudioMark({
  app,
  size = 32,
}: {
  app?: string;
  size?: number;
}) {
  const mark = app === undefined ? undefined : markOf(app);
  return (
    <svg
      aria-hidden="true"
      className="studio-mark"
      height={size}
      viewBox={
        mark === undefined
          ? cubesViewBox
          : `0 0 ${String(markSize)} ${String(markSize)}`
      }
      width={size}
    >
      {mark === undefined ? (
        <g transform={cubesTransform}>
          {cubes.map((cube) => (
            <path key={cube} d={cube} />
          ))}
        </g>
      ) : (
        <path d={mark} fillRule="evenodd" />
      )}
    </svg>
  );
}
