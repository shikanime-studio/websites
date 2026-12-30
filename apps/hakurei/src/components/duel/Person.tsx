import type { Cell } from "../../lib/duel";
import { at } from "../../lib/at";

export interface Picture {
  readonly href: string;
  readonly width: number;
  readonly height: number;
}

/** Somebody on the board, whose feet stand in the middle of a cell. */
export function Person({
  who,
  picture: { href, width, height },
  cell,
  strikes,
}: {
  who: string;
  picture: Picture;
  cell: Cell;
  /** How often they were struck. Each time shakes them. */
  strikes: number;
}) {
  return (
    <g className="person" data-person={who} style={at(cell)}>
      <ellipse rx="44" ry="20" />
      <image
        data-struck={strikes > 0 || undefined}
        height={height}
        href={href}
        // Another picture each time, as an animation only runs once on one.
        key={strikes}
        width={width}
        x={-width / 2}
        y={12 - height}
      />
    </g>
  );
}
