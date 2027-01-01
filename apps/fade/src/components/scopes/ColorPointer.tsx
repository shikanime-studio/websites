import { useAtomSet } from "@effect/atom-react";
import { useEffect, useEffectEvent, useRef } from "react";
import { colorAt } from "../../lib/photos/pixel";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";

/** Tells the scopes which color a mouse or a pen is over. */
export function ColorPointer({ bitmap }: { bitmap: ImageBitmap }) {
  const ref = useRef<HTMLSpanElement>(null);
  const placeRef = useRef<{ readonly x: number; readonly y: number }>(null);
  const point = useAtomSet(pointedColorAtom);
  const tell = useEffectEvent(() => {
    const place = placeRef.current;
    point(place && { color: colorAt(bitmap, place), x: place.x });
  });

  // An edit can change the color while the pointer rests.
  useEffect(() => tell(), [bitmap]);

  useEffect(() => {
    const stage = ref.current?.parentElement;
    if (!stage) return;
    const onMove = ({ clientX, clientY, pointerType }: PointerEvent) => {
      // A finger covers what it is over.
      if (pointerType === "touch") return;
      const photo = stage.querySelector("canvas")!.getBoundingClientRect();
      const x = (clientX - photo.left) / photo.width;
      const y = (clientY - photo.top) / photo.height;
      const isOver = Math.min(x, y) >= 0 && Math.max(x, y) < 1;
      placeRef.current = isOver ? { x, y } : null;
      tell();
    };
    const onLeave = () => {
      placeRef.current = null;
      tell();
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      onLeave();
    };
  }, []);

  return <span ref={ref} hidden />;
}
