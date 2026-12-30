import type { RatingChange } from "../../lib/ratings/ratings";
import type { Command } from "../../lib/settings";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { isKey, isTypedElsewhere } from "../../lib/keys";
import { rateAtom } from "../../lib/ratings/rate-atoms";
import { keyFor, keymapsAtom } from "../../lib/settings";
import { useKeydown } from "../useKeydown";

const Changes: ReadonlyArray<readonly [Command, RatingChange]> = [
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
  const keymaps = useAtomValue(keymapsAtom);
  const rate = useAtomSet(rateAtom);
  useKeydown((event) => {
    if (event.defaultPrevented || isTypedElsewhere(event)) return;
    // A key that is held would go through the whole shoot.
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const found = Changes.find(([command]) =>
      isKey(event, keyFor(keymaps, command)),
    );
    if (!found) return;
    event.preventDefault();
    rate(found[1]);
  });
}
