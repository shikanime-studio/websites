import type { ReactNode } from "react";
import type { Part, Space } from "../../tiles/grid";
import type { Box, Placed, PlacedSpace } from "../../tiles/grid-boxes";
import type { GridChange } from "../../tiles/grid-changes";
import type {
  HeldPanels,
  TilePanel,
  TileRoom,
} from "../../tiles/tiles-context";
import { Equal } from "effect";
import { useEffect, useMemo, useRef, useState } from "react";
import { frontOf } from "../../tiles/grid";
import { inPageOrder, placeIn } from "../../tiles/grid-boxes";
import { AreaAttribute } from "../../tiles/marks";
import { HeldContext, TilesContext } from "../../tiles/tiles-context";
import { useElementSize } from "../../useElementSize";
import { DropMark } from "./DropMark";
import { FoldedTile } from "./FoldedTile";
import { OpenTile } from "./OpenTile";
import { TileEdge } from "./TileEdge";

export interface StudioTilesProps {
  /** What can stand in the tiles. One that the grid does not name is not shown. */
  panels: readonly TilePanel[];
  /** Where the panels stand, with a panel `preview` that the others are around. */
  grid: Part;
  /** Takes what was dragged, folded, resized or brought to the front. */
  onChange: (change: GridChange) => void;
  /** What is in a panel. It is told whether it is wider than high. */
  renderPanel: (id: string, room: TileRoom) => ReactNode;
  /** What stands at the end of the title of a panel, such as a question mark. */
  renderAside?: (id: string) => ReactNode;
  /** Whether a tile is folded that nobody folded or opened yet. */
  startsFolded?: (space: Space) => boolean;
  /** Where something else goes that the app has people drag over the tiles. */
  mark?: Box | undefined;
  /** Told where all tiles are on screen, and null once they are gone. */
  onPlaced?: (placed: Placed | null) => void;
}

/** Tells where the tiles are, once for each time that they move. */
function useTelling(
  placed: Placed,
  onPlaced: StudioTilesProps["onPlaced"],
): void {
  const toldRef = useRef<Placed>(null);
  useEffect(() => {
    if (Equal.equals(toldRef.current, placed)) return;
    toldRef.current = placed;
    onPlaced?.(placed);
  }, [placed, onPlaced]);
  useEffect(
    () => () => {
      toldRef.current = null;
      onPlaced?.(null);
    },
    [onPlaced],
  );
}

/** Keeps what is dragged. What is around does not change with every move. */
function Holding({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState<HeldPanels | null>(null);
  const value = useMemo(() => ({ held, hold: setHeld }), [held]);
  return <HeldContext value={value}>{children}</HeldContext>;
}

const never = () => false;

/**
 * Panels around the one that matters most, in tiles that people drag, fold and
 * resize. Panels that share a tile are tabs. The app keeps the grid, and changes
 * it with `changeGrid`. It fills the height that is left in a column.
 */
export function StudioTiles({
  panels,
  grid,
  onChange,
  renderPanel,
  renderAside,
  startsFolded = never,
  mark,
  onPlaced,
}: StudioTilesProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const panel = (id: string) => panels.find((one) => one.id === id);
  const placed = placeIn(
    grid,
    { left: 0, top: 0, width, height },
    { panel, isFolded: (space) => space.isFolded ?? startsFolded(space) },
  );
  useTelling(placed, onPlaced);
  const value = { placed, panel, change: onChange, renderPanel, renderAside };
  return (
    <TilesContext value={value}>
      <Holding>
        <div ref={ref} {...{ [AreaAttribute]: "" }} className="studio-tiles">
          {width > 0 ? <Tiles placed={placed} /> : null}
          <DropMark mark={mark} />
        </div>
      </Holding>
    </TilesContext>
  );
}

/**
 * All of them are next to each other in the page, wherever they are on screen,
 * so that none starts again when it or another one moves.
 */
function Tiles({ placed: { spaces, edges } }: { placed: Placed }) {
  return (
    <>
      {inPageOrder(spaces).map((one) => (
        <Tile key={frontOf(one.space)} {...one} />
      ))}
      {edges.map((edge) => (
        <TileEdge key={`${edge.axis}:${edge.ids.join()}`} edge={edge} />
      ))}
    </>
  );
}

function Tile({ space, box, look }: PlacedSpace) {
  const { left, top, width, height } = box;
  return (
    <div className="studio-tiles__tile" style={{ left, top, width, height }}>
      {look === "open" ? (
        <OpenTile space={space} box={box} />
      ) : (
        <FoldedTile space={space} look={look} width={width} />
      )}
    </div>
  );
}
