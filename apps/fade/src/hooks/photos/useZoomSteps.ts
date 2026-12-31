import { useAtomSet } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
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
  useHotkey(shortcuts.toggleZoom, toggle);
  return { closer, further, toggle };
}
