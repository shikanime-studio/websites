import type { Spot } from "@shikanime-studio/images";
import type { PointerEvent } from "react";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { frameUvOf } from "@shikanime-studio/images";
import { useRef } from "react";
import {
  retouchActionAtom,
  retouchFramingAtom,
  selectedSpotAtom,
  spotsAtom,
} from "../lib/retouch-atoms";
import { shownHeightAtom, shownPlaceAtom } from "../lib/zoom-atoms";

/** A circle around each spot, and one where the selected gets its cover. */
export function SpotMarks() {
  const shown = useAtomValue(shownPlaceAtom);
  const framing = useAtomValue(retouchFramingAtom);
  const height = useAtomValue(shownHeightAtom);
  const spots = useAtomValue(spotsAtom);
  const selected = useAtomValue(selectedSpotAtom);
  if (!shown || !framing) return null;
  const { place, ratio } = shown;

  /** In pixels of the screen, from the corner of the photo. */
  const markOf = (x: number, y: number, size: number) => {
    const [across, down] = frameUvOf(framing, [x, y]);
    return {
      cx: across * place.width,
      cy: down * place.height,
      r: size * height,
    };
  };
  const current = selected === null ? undefined : spots[selected];

  return (
    <svg
      viewBox={`0 0 ${place.width} ${place.height}`}
      className="pointer-events-none absolute overflow-visible"
      style={{
        left: place.left / ratio,
        top: place.top / ratio,
        width: place.width / ratio,
        height: place.height / ratio,
      }}
      fill="transparent"
      stroke="white"
    >
      {current && <Line spot={current} markOf={markOf} />}
      {spots.map(({ x, y, size }, index) => (
        <Mark
          // Spots have no name but their place in the list.
          key={`spot ${String(index)}`}
          label={`Spot ${index + 1}`}
          index={index}
          end="spot"
          isSelected={index === selected}
          {...markOf(x, y, size)}
        />
      ))}
      {current && selected !== null && (
        <Mark
          label={`Source of spot ${selected + 1}`}
          index={selected}
          end="source"
          isSelected
          strokeDasharray="4 3"
          {...markOf(current.fromX, current.fromY, current.size)}
        />
      )}
    </svg>
  );
}

function Line({
  spot,
  markOf,
}: {
  spot: Spot;
  markOf: (x: number, y: number, size: number) => { cx: number; cy: number };
}) {
  const from = markOf(spot.fromX, spot.fromY, spot.size);
  const to = markOf(spot.x, spot.y, spot.size);
  return (
    <path
      d={`M${from.cx},${from.cy}L${to.cx},${to.cy}`}
      strokeOpacity={0.6}
      vectorEffect="non-scaling-stroke"
    />
  );
}

interface MarkProps {
  label: string;
  index: number;
  end: "spot" | "source";
  isSelected: boolean;
  cx: number;
  cy: number;
  r: number;
  strokeDasharray?: string;
}

/** A circle to drag. */
function Mark({ label, index, end, isSelected, ...circle }: MarkProps) {
  const retouch = useAtomSet(retouchActionAtom);
  /** From the middle of the circle to where it was picked up. */
  const gripRef = useRef<{ x: number; y: number }>(null);
  const boxOf = (event: PointerEvent<SVGCircleElement>) =>
    event.currentTarget.ownerSVGElement!.getBoundingClientRect();

  return (
    <circle
      {...circle}
      role="button"
      aria-label={label}
      aria-pressed={isSelected}
      tabIndex={0}
      className="pointer-events-auto cursor-move"
      strokeWidth={isSelected ? 2 : 1}
      vectorEffect="non-scaling-stroke"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          retouch({ _tag: "select", index });
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          retouch({ _tag: "remove", index });
        }
      }}
      onPointerDown={(event) => {
        // The photo below would move, or get another spot.
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        retouch({ _tag: "select", index });
        const { left, top, width, height } =
          event.currentTarget.getBoundingClientRect();
        gripRef.current = {
          x: event.clientX - left - width / 2,
          y: event.clientY - top - height / 2,
        };
      }}
      onPointerMove={(event) => {
        const grip = gripRef.current;
        if (!grip) return;
        const box = boxOf(event);
        const to = {
          x: (event.clientX - grip.x - box.left) / box.width,
          y: (event.clientY - grip.y - box.top) / box.height,
        };
        retouch({ _tag: "move", end, to });
      }}
      onLostPointerCapture={() => {
        gripRef.current = null;
      }}
    />
  );
}
