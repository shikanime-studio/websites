import type { RatingChange } from "../../lib/ratings/ratings";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { useAtomSet } from "@effect/atom-react";
import { useHotkeys } from "@tanstack/react-hotkeys";
import { rateAtom } from "../../lib/ratings/rate-atoms";
import { isAmongPhotos } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

const Changes: ReadonlyArray<readonly [ShortcutId, RatingChange]> = [
  ["stars0", { stars: 0 }],
  ["stars1", { stars: 1 }],
  ["stars2", { stars: 2 }],
  ["stars3", { stars: 3 }],
  ["stars4", { stars: 4 }],
  ["stars5", { stars: 5 }],
  ["pick", { flag: "picked" }],
  ["unmark", { flag: "unmarked" }],
  ["reject", { flag: "rejected" }],
];

/** Rates the photo on screen, or those chosen, with one key. */
export function useRatingKeys() {
  const rate = useAtomSet(rateAtom);
  useHotkeys(
    Changes.map(([id, change]) => ({
      hotkey: shortcuts[id],
      callback: () => rate(change),
      // A key that is held would go through the whole shoot.
      options: { requireReset: true },
    })),
    { enabled: isAmongPhotos },
  );
}
