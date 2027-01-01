import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { pointIn, wheelOf } from "../../lib/photos/gestures";
import { zoomActionAtom } from "../../lib/photos/zoom-atoms";

/** Hears the wheel over an element. */
export function useStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const zoom = useAtomSet(zoomActionAtom);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    // React listens without a way to stop the page itself from zooming.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoom(wheelOf(event, pointIn(stage, event)));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [zoom]);

  return stageRef;
}
