import type { RoundKind } from "../../lib/judging/round-atoms";
import type { FileItem } from "../../lib/photos/fs";
import type { RatingChange } from "../../lib/ratings/ratings";
import { useAtom } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { roundAtom } from "../../lib/judging/round-atoms";
import { isOverNothing } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { useRateHotkeys } from "../ratings/useRateHotkeys";

const TurnKeys = { enabled: isOverNothing, conflictBehavior: "allow" } as const;

/**
 * Photos side by side. One of them has the keys: the arrows go to another, and
 * those for stars and marks are the same as for a photo alone.
 */
export function useRound(kind: RoundKind) {
  const [{ front, at, waiting, past }, act] = useAtom(roundAtom(kind));
  const turnTo = (to: number) => act({ _tag: "turnTo", at: to });
  const rate = (file: FileItem, change: RatingChange) =>
    act({ _tag: "rate", key: file.key, change });

  useHotkey(shortcuts.navigatePrevious, () => turnTo(at - 1), TurnKeys);
  useHotkey(shortcuts.navigateNext, () => turnTo(at + 1), TurnKeys);
  useRateHotkeys((change) => {
    const file = front[at];
    if (file) rate(file, change);
  }, isOverNothing);

  return {
    front,
    waiting,
    /** Without it, there is nothing to take back. */
    undo: past.length > 0 ? () => act({ _tag: "undo" }) : undefined,
    keep: () => act({ _tag: "keep" }),
    /** What a photo in front needs to be shown and rated. */
    photoAt: (file: FileItem, place: number) => ({
      fileItem: file,
      isAt: place === at && front.length > 1,
      onTurnTo: () => turnTo(place),
      onRate: (change: RatingChange) => rate(file, change),
    }),
  };
}
