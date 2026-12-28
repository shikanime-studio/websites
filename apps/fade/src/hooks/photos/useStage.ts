import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { pointIn, wheelOf } from "../../lib/photos/gestures";
import { viewportAtom, zoomActionAtom } from "../../lib/photos/zoom-atoms";

/** Tells how large an element is, and hears its wheel. */
export function useStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const setViewport = useAtomSet(viewportAtom);
  const zoom = useAtomSet(zoomActionAtom);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      const ratio = devicePixelRatio;
      setViewport({
        width: Math.round(stage.clientWidth * ratio),
        height: Math.round(stage.clientHeight * ratio),
        ratio,
      });
    });
    observer.observe(stage);

    // React listens without a way to stop the page itself from zooming.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoom(wheelOf(event, pointIn(stage, event)));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      stage.removeEventListener("wheel", onWheel);
    };
  }, [setViewport, zoom]);

  return stageRef;
}
