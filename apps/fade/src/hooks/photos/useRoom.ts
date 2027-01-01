import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { viewportAtom } from "../../lib/photos/viewport-atoms";

/** Tells how large an element is, so that the photo is drawn for it at once. */
export function useRoom() {
  const roomRef = useRef<HTMLDivElement>(null);
  const setViewport = useAtomSet(viewportAtom);

  useEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    const observer = new ResizeObserver(() => {
      const ratio = devicePixelRatio;
      setViewport({
        width: Math.round(room.clientWidth * ratio),
        height: Math.round(room.clientHeight * ratio),
        ratio,
      });
    });
    observer.observe(room);
    return () => observer.disconnect();
  }, [setViewport]);

  return roomRef;
}
