import type { Part } from "@shikanime-studio/design/tiles/grid";
import type { PlacedSpace } from "@shikanime-studio/design/tiles/grid-boxes";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { frontOf, holdsPreview } from "@shikanime-studio/design/tiles/grid";
import { BarHeight, placeIn } from "@shikanime-studio/design/tiles/grid-boxes";
import { usePanels } from "../../hooks/workspace/usePanels";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** The window that it is drawn for, in pixels. */
const Window = { left: 0, top: 0, width: 1280, height: 800 };
const IconSize = 72;
const Line = 8;

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

/**
 * Where the tiles are, small, each with the icon of its front one. What is
 * inside lies where the photo does.
 */
export function DeskPicture({
  grid,
  children,
}: {
  grid: Part;
  children?: ReactNode;
}) {
  const { place, panel, seenIn, isFolded } = usePanels();
  const { spaces } = placeIn(seenIn(grid), Window, { panel, isFolded });
  const photo = spaces.find(({ space }) => holdsPreview(space))?.box;
  return (
    <div
      aria-hidden
      className="border-border text-secondary bg-surface relative w-full border"
    >
      <svg
        className="block w-full"
        viewBox={`0 0 ${Window.width} ${Window.height}`}
      >
        {spaces.map((placed) => {
          const id = frontOf(placed.space) ?? "";
          const front = panel(id);
          return (
            <DrawnSpace
              key={id}
              icon={front && nameIn(front, place).icon}
              placed={placed}
            />
          );
        })}
      </svg>
      {photo && children && (
        <div
          className="absolute overflow-hidden"
          style={{
            left: share(photo.left + Line, Window.width),
            top: share(photo.top + Line, Window.height),
            width: share(photo.width - 2 * Line, Window.width),
            height: share(photo.height - 2 * Line, Window.height),
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function DrawnSpace({
  icon: Icon,
  placed: { space, box, look },
}: {
  icon: LucideIcon | undefined;
  placed: PlacedSpace;
}) {
  const { left: x, top: y, width, height } = box;
  const isOpen = look === "open";
  const tab = Math.min(width, 140);
  return (
    <g>
      <rect
        {...{ x, y, width, height }}
        className={`stroke-border ${holdsPreview(space) ? "fill-current/20" : isOpen ? "fill-transparent" : "fill-current/10"}`}
        strokeWidth={Line}
      />
      {isOpen && !holdsPreview(space) && (
        <rect
          {...{ x, y, width: tab, height: BarHeight }}
          className="fill-accent-bg"
        />
      )}
      {isOpen && Icon && (
        <Icon
          height={IconSize}
          width={IconSize}
          x={x + (width - IconSize) / 2}
          y={y + (height - IconSize) / 2}
        />
      )}
    </g>
  );
}
