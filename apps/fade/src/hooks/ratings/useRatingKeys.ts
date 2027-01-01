import type { RatingChange } from "../../lib/ratings/ratings";
import { useAtomSet } from "@effect/atom-react";
import { rateOneAtom } from "../../lib/judging/mark-atoms";
import { rateAtom } from "../../lib/ratings/rate-atoms";
import { isAmongPhotos, isOneByOne } from "../../lib/shortcuts/among-photos";
import { useRateHotkeys } from "./useRateHotkeys";

/** Rates the photo on screen, or those chosen, with one key. */
export function useRatingKeys() {
  const rate = useAtomSet(rateAtom);
  const rateOne = useAtomSet(rateOneAtom);
  useRateHotkeys((change: RatingChange) => {
    if (isOneByOne()) rateOne(change);
    else rate(change);
  }, isAmongPhotos);
}
