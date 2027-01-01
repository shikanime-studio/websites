import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { rateAtom, shownRatingAtom } from "../../lib/ratings/rate-atoms";
import { flagAfterPress } from "../../lib/ratings/ratings";
import { RateButtons } from "./RateButtons";

/** Stars and marks for the photo on screen, or for all that are chosen. */
export function RateControls() {
  const rating = useAtomValue(shownRatingAtom);
  const rate = useAtomSet(rateAtom);
  return (
    <RateButtons
      rating={rating}
      onStars={(stars) => rate({ stars })}
      onFlag={(flag) => rate({ flag: flagAfterPress(rating.flag, flag) })}
    />
  );
}
