import type { Spot } from "@shikanime-studio/images";
import type { Point } from "../../lib/photos/zoom";
import type { PlacedShape } from "../../lib/retouch/retouch";
import { useAtomValue } from "@effect/atom-react";
import { frameUvOf, pathOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { shownFramingAtom } from "../../lib/photos/framing-atoms";
import { onPage } from "../../lib/photos/zoom";
import { shownHeightAtom, shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import { lineThrough, pairsOf, roundLine } from "../../lib/retouch/marks";
import { removalsAtom } from "../../lib/retouch/removal-atoms";
import {
  healStrokeAtom,
  selectedSpotAtom,
  spotToolAtom,
} from "../../lib/retouch/retouch-atoms";
import { spotsAtom } from "../../lib/retouch/spots-atom";
import { SpotCursor } from "./SpotCursor";
import { SpotMark } from "./SpotMark";

/** What each spot covers, and where the selected gets its cover. */
export function SpotMarks() {
  const t = useWords();
  const shown = useAtomValue(shownPlaceAtom);
  const framing = useAtomValue(shownFramingAtom);
  const height = useAtomValue(shownHeightAtom);
  const spots = useAtomValue(spotsAtom);
  const selected = useAtomValue(selectedSpotAtom);
  const stroke = useAtomValue(healStrokeAtom);
  const removals = useAtomValue(removalsAtom);
  const { size: brushSize } = useAtomValue(spotToolAtom);
  if (!shown || !framing) return null;
  const { place, ratio } = shown;

  /** In pixels of the screen, from the corner of the photo. */
  const onScreen = ({ x, y }: Point): Point => {
    const [across, down] = frameUvOf(framing, [x, y]);
    return { x: across * place.width, y: down * place.height };
  };
  const markOf = (spot: PlacedShape) => ({
    places: pairsOf(pathOf(spot)).map(onScreen),
    radius: spot.size * height,
  });
  const sourceOf = (spot: Spot) =>
    markOf({ ...spot, x: spot.fromX, y: spot.fromY });
  const current = selected === null ? undefined : spots[selected];
  // A removed object is covered with many places, and has no source to drag.
  const sourced = current?.fill ? undefined : current;

  return (
    <svg
      viewBox={`0 0 ${place.width} ${place.height}`}
      className="pointer-events-none absolute overflow-visible"
      style={onPage(place, ratio)}
      fill="transparent"
      stroke="white"
    >
      <SpotCursor
        width={place.width}
        height={place.height}
        radius={brushSize * height}
      />
      {sourced && (
        <path
          d={lineThrough([
            markOf(sourced).places[0]!,
            sourceOf(sourced).places[0]!,
          ])}
          strokeOpacity={0.6}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {spots.map((spot, index) => (
        <SpotMark
          // eslint-disable-next-line react/index-key -- Spots have no other name.
          key={`spot ${String(index)}`}
          label={t("retouch.spot", { number: index + 1 })}
          index={index}
          end="spot"
          isSelected={index === selected}
          isFixed={spot.fill !== undefined}
          {...markOf(spot)}
        />
      ))}
      {sourced && selected !== null && (
        <SpotMark
          label={t("retouch.source", { number: selected + 1 })}
          index={selected}
          end="source"
          isSelected
          {...sourceOf(sourced)}
        />
      )}
      {removals.map((shape) => {
        const { places, radius } = markOf(shape);
        return (
          <path
            key={pathOf(shape).join()}
            className="animate-pulse"
            d={lineThrough([...places, places.at(-1)!])}
            strokeWidth={2 * radius}
            strokeOpacity={0.4}
            {...roundLine}
          />
        );
      })}
      {stroke && (
        <path
          d={lineThrough([...stroke, stroke.at(-1)!].map(onScreen))}
          strokeWidth={2 * brushSize * height}
          strokeOpacity={0.4}
          {...roundLine}
        />
      )}
    </svg>
  );
}
