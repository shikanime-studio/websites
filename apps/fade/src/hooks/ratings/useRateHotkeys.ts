import type { RatingChange } from "../../lib/ratings/ratings";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import { useHotkeys } from "@tanstack/react-hotkeys";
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

/** The keys for stars and marks, wherever photos are rated. */
export function useRateHotkeys(
  onRate: (change: RatingChange) => void,
  enabled: () => boolean,
) {
  useHotkeys(
    Changes.map(([id, change]) => ({
      hotkey: shortcuts[id],
      callback: () => onRate(change),
      // A key that is held would go through the whole shoot.
      options: { requireReset: true },
    })),
    // In a text field, every key is for the text. Photos side by side have the
    // same keys as one alone, and only one of both is on.
    { enabled, ignoreInputs: true, conflictBehavior: "allow" },
  );
}
