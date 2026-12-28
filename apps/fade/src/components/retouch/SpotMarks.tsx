import type { Spot } from "@shikanime-studio/images";
import type { Point } from "../../lib/photos/zoom";
import { useAtomValue } from "@effect/atom-react";
import { frameUvOf, pathOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { onPage } from "../../lib/photos/zoom";
import { shownHeightAtom, shownPlaceAtom } from "../../lib/photos/zoom-atoms";
import { lineThrough, pairsOf, roundLine } from "../../lib/retouch/marks";
import {
  healStrokeAtom,
  retouchFramingAtom,
  selectedSpotAtom,
  spotsAtom,
  spotToolAtom,
} from "../../lib/retouch/retouch-atoms";
import { SpotMark } from "./SpotMark";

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
      style={onPage(place, ratio)}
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
        <SpotMark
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
        <SpotMark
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
          {...roundLine}
        />
      )}
    </svg>
  );
}
