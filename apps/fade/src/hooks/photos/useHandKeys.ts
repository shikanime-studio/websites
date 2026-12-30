import type { RefObject } from "react";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { useHeldKeys, useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useRef } from "react";
import { isHandLentAtom, isHandTakenAtom } from "../../lib/photos/tool-atom";
import { isAmongPhotos } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** What is written in, or chosen from, with Space. */
const Fields = "input:not([type=range]), textarea, select, [contenteditable]";

/**
 * Whether Space is for the photo, and not for a field or the button that the
 * keyboard is on. A button that was clicked has the focus too, but who then goes
 * over the photo is not about to press it again.
 */
function useIsFree(stageRef: RefObject<Element | null>) {
  const isPointingRef = useRef(false);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const point = () => (isPointingRef.current = true);
    const forget = () => (isPointingRef.current = false);
    stage.addEventListener("pointermove", point);
    stage.addEventListener("pointerleave", forget);
    document.addEventListener("focusin", forget);
    return () => {
      stage.removeEventListener("pointermove", point);
      stage.removeEventListener("pointerleave", forget);
      document.removeEventListener("focusin", forget);
    };
  }, [stageRef]);

  return () => {
    const focused = document.activeElement;
    if (focused?.matches(Fields) || !isAmongPhotos()) return false;
    const isOnPhoto = focused === document.body || focused === stageRef.current;
    return isOnPhoto || isPointingRef.current;
  };
}

/** A key takes the hand or puts it away, and another lends it while held. */
export function useHandKeys(stageRef: RefObject<Element | null>) {
  const [isTaken, take] = useAtom(isHandTakenAtom);
  const lend = useAtomSet(isHandLentAtom);
  const heldKeys = useHeldKeys();
  const isFree = useIsFree(stageRef);

  useHotkey(shortcuts.toggleHand, () => take(!isTaken), {
    enabled: isAmongPhotos,
    requireReset: true,
  });
  useHotkey(shortcuts.holdHand, () => lend(true), {
    enabled: isFree,
    ignoreInputs: false,
  });
  // Without it, letting go would still press a button that was clicked.
  useHotkey(shortcuts.holdHand, () => lend(false), {
    enabled: isFree,
    eventType: "keyup",
    ignoreInputs: false,
  });
  // The window can lose the keys before they are let go.
  useEffect(() => {
    if (heldKeys.length === 0) lend(false);
  }, [heldKeys, lend]);
  useEffect(() => () => lend(false), [lend]);
}
