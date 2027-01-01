import type { PointerEvent } from "react";
import type { OnPage } from "../../lib/photos/gestures";
import type { Point } from "../../lib/photos/zoom";
import { useAtomMount, useAtomSet, useAtomValue } from "@effect/atom-react";
import { PAGE_POLICY } from "../../lib/config";
import { brushAtom, paintActionAtom } from "../../lib/masks/brush-atoms";
import { pickColorsAtom, pickForCurveAtom } from "../../lib/masks/range-atoms";
import { hasSlipped, isOnPhoto, swipeOf } from "../../lib/photos/gestures";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { graspAtom, pullActionAtom } from "../../lib/pull/pull-atoms";
import { reshapeActionAtom } from "../../lib/reshape/reshape-atoms";
import { retouchActionAtom } from "../../lib/retouch/retouch-atoms";
import { useGallery } from "./useGallery";

/** What one pointer does from where it came down until it is let go. */
export interface Stroke {
  /** Without it, the pointer moves the photo. */
  readonly move?: (event: PointerEvent, to: readonly Point[]) => void;
  readonly end?: (event: PointerEvent) => void;
  /** Another pointer came: they pinch the photo instead. */
  readonly pinch?: () => void;
  /** The browser took the pointer away before it was let go. */
  readonly lose?: () => void;
}

/** Begins a stroke at a place of the photo, or `null` to move the photo. */
export type Tool = (event: PointerEvent, start: Point) => Stroke | null;

/** What a click or a stroke covers is healed. */
function useHealing(): Tool {
  const retouch = useAtomSet(retouchActionAtom);
  const cancel = () => retouch({ _tag: "cancel" });
  return (event, start) => {
    if (!isOnPhoto(start)) return null;
    const { clientX, clientY } = event;
    let isClick = true;
    retouch({ _tag: "start", at: start });
    return {
      move: (moved, to) => {
        isClick &&= !hasSlipped({ clientX, clientY }, moved);
        if (!isClick) retouch({ _tag: "paint", to });
      },
      end: () => retouch({ _tag: "heal" }),
      pinch: cancel,
      lose: cancel,
    };
  };
}

/** What a stroke goes over is bent, while it is made. */
function useReshaping(): Tool {
  const reshape = useAtomSet(reshapeActionAtom);
  const undo = () => reshape({ _tag: "undo" });
  return (_, start) => {
    if (!isOnPhoto(start)) return null;
    reshape({ _tag: "start", at: start });
    return {
      move: (_event, to) => reshape({ _tag: "move", to }),
      end: () => reshape({ _tag: "end" }),
      pinch: undo,
      lose: undo,
    };
  };
}

/** The colors that the pointer goes over become the range of a step. */
function usePicking(): Tool {
  const pick = useAtomSet(pickColorsAtom);
  return (_, start) => {
    const places = [start];
    return {
      move: (_event, to) => places.push(...to),
      end: ({ shiftKey }) => pick({ places, isAdding: shiftKey }),
    };
  };
}

/** How far a pointer went from where it came down, for what it changes. */
const wentTo = (from: OnPage, to: OnPage) => ({
  across: (to.clientX - from.clientX) / PAGE_POLICY.pull.reach,
  up: (from.clientY - to.clientY) / PAGE_POLICY.pull.reach,
});

/** A drag changes the color where it began, and a click marks it on a curve. */
function usePulling(): Tool {
  const pull = useAtomSet(pullActionAtom);
  // They go on after the press that asked for them.
  useAtomMount(graspAtom);
  useAtomMount(pickForCurveAtom);
  const cancel = () => pull({ _tag: "cancel" });
  return (event, at) => {
    if (!isOnPhoto(at)) return null;
    const { clientX, clientY } = event;
    const from = { clientX, clientY };
    let isClick = true;
    pull({ _tag: "press", at });
    return {
      move: (moved) => {
        isClick &&= !hasSlipped(from, moved);
        if (!isClick) pull({ _tag: "move", went: wentTo(from, moved) });
      },
      end: () => pull(isClick ? { _tag: "click", at } : { _tag: "release" }),
      pinch: cancel,
      lose: cancel,
    };
  };
}

/** The brush paints the mask of a step. */
function usePainting(): Tool {
  const paint = useAtomSet(paintActionAtom);
  const { erase } = useAtomValue(brushAtom);
  return ({ altKey }, start) => {
    paint({ _tag: "start", at: start, erase: erase !== altKey });
    return {
      move: (_, to) => paint({ _tag: "move", to }),
      pinch: () => paint({ _tag: "undo" }),
    };
  };
}

/** A finger that sweeps across a photo shown whole goes to the next one. */
function useSwiping(): Tool {
  const { navigateNext, navigatePrevious } = useGallery();
  return ({ pointerType, clientX, clientY }) => {
    if (pointerType !== "touch") return null;
    return {
      end: (event) => {
        const asked = swipeOf({ clientX, clientY }, event);
        if (asked === "next") navigateNext();
        if (asked === "previous") navigatePrevious();
      },
    };
  };
}

const move: Tool = () => null;

/** What a pointer does with the tool in hand. */
export function usePhotoTool(isClose: boolean): Tool {
  const heal = useHealing();
  const reshape = useReshaping();
  const pick = usePicking();
  const paint = usePainting();
  const pull = usePulling();
  const swipe = useSwiping();
  const tool = useAtomValue(photoToolAtom);
  return tool
    ? { hand: move, pull, heal, reshape, pick, paint }[tool]
    : isClose
      ? move
      : swipe;
}
