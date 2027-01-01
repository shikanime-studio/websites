import type { Point } from "../../lib/photos/zoom";
import type { PlacedShape } from "../../lib/retouch/retouch";
import { useAtomValue } from "@effect/atom-react";
import { frameUvOf, pathOf } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { areMarksShownAtom } from "../../lib/edits/edits-atoms";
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

type OnScreen = (point: Point) => Point;

interface MarksProps {
  /** Where a place of the photo is, in pixels from the corner of it. */
  onScreen: OnScreen;
  /** Of the photo as it is shown, which the sizes of spots are parts of. */
  height: number;
}

const markOf = (spot: PlacedShape, { onScreen, height }: MarksProps) => ({
  places: pairsOf(pathOf(spot)).map(onScreen),
  radius: spot.size * height,
});

/**
 * What each spot covers, and where the selected gets its cover. What the brush
 * does right now shows also while those are put away.
 */
export function SpotMarks() {
  const shown = useAtomValue(shownPlaceAtom);
  const framing = useAtomValue(shownFramingAtom);
  const height = useAtomValue(shownHeightAtom);
  const { size } = useAtomValue(spotToolAtom);
  const areShown = useAtomValue(areMarksShownAtom);
  if (!shown || !framing) return null;
  const { place, ratio } = shown;
  const onScreen = ({ x, y }: Point): Point => {
    const [across, down] = frameUvOf(framing, [x, y]);
    return { x: across * place.width, y: down * place.height };
  };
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
        radius={size * height}
      />
      {areShown && <Spots onScreen={onScreen} height={height} />}
      <Removals onScreen={onScreen} height={height} />
      <Stroke onScreen={onScreen} height={height} />
    </svg>
  );
}

function Spots(marks: MarksProps) {
  const t = useWords();
  const spots = useAtomValue(spotsAtom);
  const selected = useAtomValue(selectedSpotAtom);
  const current = selected === null ? undefined : spots[selected];
  // A removed object is covered with many places, and has no source to drag.
  const sourced = current?.fill ? undefined : current;
  const spot = sourced && markOf(sourced, marks);
  const source =
    sourced &&
    markOf({ ...sourced, x: sourced.fromX, y: sourced.fromY }, marks);
  return (
    <>
      {spot && source && (
        <path
          d={lineThrough([spot.places[0]!, source.places[0]!])}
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
          {...markOf(spot, marks)}
        />
      ))}
      {source && selected !== null && (
        <SpotMark
          label={t("retouch.source", { number: selected + 1 })}
          index={selected}
          end="source"
          isSelected
          {...source}
        />
      )}
    </>
  );
}

/** What is being taken out of the photo. */
function Removals(marks: MarksProps) {
  return useAtomValue(removalsAtom).map((shape) => {
    const { places, radius } = markOf(shape, marks);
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
  });
}

/** What the brush went over, until it is let go. */
function Stroke({ onScreen, height }: MarksProps) {
  const stroke = useAtomValue(healStrokeAtom);
  const { size } = useAtomValue(spotToolAtom);
  if (!stroke) return null;
  return (
    <path
      d={lineThrough([...stroke, stroke.at(-1)!].map(onScreen))}
      strokeWidth={2 * size * height}
      strokeOpacity={0.4}
      {...roundLine}
    />
  );
}
