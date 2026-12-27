import type { Spot } from "@shikanime-studio/images";
import type { KeyboardEvent, PointerEvent } from "react";
import type { Point } from "../../lib/photos/zoom";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { frameUvOf, pathOf } from "@shikanime-studio/images";
import { useRef } from "react";
import { useWords } from "../../i18n/messages";
import { shownHeightAtom, shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import {
  healStrokeAtom,
  retouchActionAtom,
  retouchFramingAtom,
  selectedSpotAtom,
  spotsAtom,
  spotToolAtom,
} from "../../lib/retouch/retouch-atoms";

/** Places in turns of x and y, as points. */
const pairsOf = (values: readonly number[]): Point[] =>
  Array.from({ length: values.length / 2 }, (_, i) => ({
    x: values[i * 2]!,
    y: values[i * 2 + 1]!,
  }));

const lineThrough = (places: readonly Point[]) =>
  `M${places.map(({ x, y }) => `${x},${y}`).join("L")}`;

const round = {
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** What each spot covers, and where the selected gets its cover. */
export function SpotMarks() {
  const t = useWords();
  const shown = useAtomValue(shownPlaceAtom);
  const framing = useAtomValue(retouchFramingAtom);
  const height = useAtomValue(shownHeightAtom);
  const spots = useAtomValue(spotsAtom);
  const selected = useAtomValue(selectedSpotAtom);
  const stroke = useAtomValue(healStrokeAtom);
  const { size: brushSize } = useAtomValue(spotToolAtom);
  if (!shown || !framing) return null;
  const { place, ratio } = shown;

  /** In pixels of the screen, from the corner of the photo. */
  const onScreen = ({ x, y }: Point): Point => {
    const [across, down] = frameUvOf(framing, [x, y]);
    return { x: across * place.width, y: down * place.height };
  };
  const markOf = (spot: Spot) => ({
    places: pairsOf(pathOf(spot)).map(onScreen),
    radius: spot.size * height,
  });
  const sourceOf = (spot: Spot) =>
    markOf({ ...spot, x: spot.fromX, y: spot.fromY });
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
      {current && (
        <path
          d={lineThrough([
            markOf(current).places[0]!,
            sourceOf(current).places[0]!,
          ])}
          strokeOpacity={0.6}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {spots.map((spot, index) => (
        <Mark
          // Spots have no name but their place in the list.
          key={`spot ${String(index)}`}
          label={t("retouch.spot", { number: index + 1 })}
          index={index}
          end="spot"
          isSelected={index === selected}
          {...markOf(spot)}
        />
      ))}
      {current && selected !== null && (
        <Mark
          label={t("retouch.source", { number: selected + 1 })}
          index={selected}
          end="source"
          isSelected
          {...sourceOf(current)}
        />
      )}
      {stroke && (
        <path
          d={lineThrough([...stroke, stroke.at(-1)!].map(onScreen))}
          strokeWidth={2 * brushSize * height}
          strokeOpacity={0.4}
          {...round}
        />
      )}
    </svg>
  );
}

interface MarkProps {
  label: string;
  index: number;
  end: "spot" | "source";
  isSelected: boolean;
  /** Where it was painted; a single place is a circle. */
  places: readonly Point[];
  radius: number;
}

/** What a spot covers, or its source, to drag. */
function Mark({ label, index, end, isSelected, places, radius }: MarkProps) {
  const retouch = useAtomSet(retouchActionAtom);
  /** From the first place of the mark to where it was picked up. */
  const gripRef = useRef<Point>(null);
  const [first] = places;
  /** Where a pointer is, in pixels of the screen from the photo's corner. */
  const pointIn = (event: PointerEvent<SVGElement>) => {
    const svg = event.currentTarget.ownerSVGElement!;
    const { left, top, width, height } = svg.getBoundingClientRect();
    const across = (event.clientX - left) / width;
    const down = (event.clientY - top) / height;
    const { width: wide, height: high } = svg.viewBox.baseVal;
    return { x: across * wide, y: down * high, wide, high };
  };

  const props = {
    role: "button",
    "aria-label": label,
    "aria-pressed": isSelected,
    tabIndex: 0,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        retouch({ _tag: "select", index });
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        retouch({ _tag: "remove", index });
      }
    },
    onPointerDown: (event: PointerEvent<SVGElement>) => {
      // The photo below would get another spot.
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      retouch({ _tag: "select", index });
      const at = pointIn(event);
      gripRef.current = { x: at.x - first!.x, y: at.y - first!.y };
    },
    onPointerMove: (event: PointerEvent<SVGElement>) => {
      const grip = gripRef.current;
      if (!grip) return;
      const { x, y, wide, high } = pointIn(event);
      const to = { x: (x - grip.x) / wide, y: (y - grip.y) / high };
      retouch({ _tag: "move", end, to });
    },
    onLostPointerCapture: () => {
      gripRef.current = null;
    },
  };

  if (places.length > 1) {
    return (
      <path
        {...props}
        {...round}
        d={lineThrough(places)}
        className="cursor-move"
        style={{
          pointerEvents: "stroke",
          // Tells it from what is as pale as it is.
          filter: "drop-shadow(0 0 1px black)",
        }}
        strokeWidth={2 * radius}
        strokeOpacity={end === "source" ? 0.15 : isSelected ? 0.4 : 0.25}
      />
    );
  }
  return (
    <circle
      {...props}
      cx={first!.x}
      cy={first!.y}
      r={radius}
      className="pointer-events-auto cursor-move"
      strokeWidth={isSelected ? 2 : 1}
      strokeDasharray={end === "source" ? "4 3" : undefined}
      vectorEffect="non-scaling-stroke"
    />
  );
}
