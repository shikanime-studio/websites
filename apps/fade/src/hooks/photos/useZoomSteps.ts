import { useAtomSet } from "@effect/atom-react";
import { useAppHotkeys, useHotkey } from "@tanstack/react-hotkeys";
import { zoomActionAtom } from "../../lib/photos/zoom-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** What changes how large the photo is shown, with the keys for it. */
export function useZoomSteps() {
  const zoom = useAtomSet(zoomActionAtom);
  const closer = () => zoom({ _tag: "in" });
  const further = () => zoom({ _tag: "out" });
  const toggle = () => zoom({ _tag: "toggle" });
  useHotkey(shortcuts.zoomIn, closer);
  useHotkey(shortcuts.zoomOut, further);
  // Space is also for buttons, so what the photo is on listens to that.
  const isSpace = useAppHotkeys().toggleZoom.hotkey === "Space";
  useHotkey(shortcuts.toggleZoom, toggle, { enabled: !isSpace });
  return { closer, further, toggle };
}
