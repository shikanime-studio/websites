import { useAtomSet } from "@effect/atom-react";
import { useEffect, useEffectEvent, useRef } from "react";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";

let reader: OffscreenCanvasRenderingContext2D | undefined;

/** Reads one pixel after another, without a copy of the whole photo. */
function colorAt(bitmap: ImageBitmap, x: number, y: number) {
  reader ??= new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  })!;
  const at = (share: number, size: number) =>
    Math.min(size - 1, Math.floor(share * size));
  const [left, top] = [at(x, bitmap.width), at(y, bitmap.height)];
  reader.drawImage(bitmap, left, top, 1, 1, 0, 0, 1, 1);
  const [r, g, b] = reader.getImageData(0, 0, 1, 1).data;
  return [r! / 255, g! / 255, b! / 255] as const;
}

/** Tells the scopes which color a mouse or a pen is over. */
export function ColorPointer({ bitmap }: { bitmap: ImageBitmap }) {
  const ref = useRef<HTMLSpanElement>(null);
  const placeRef = useRef<{ readonly x: number; readonly y: number }>(null);
  const point = useAtomSet(pointedColorAtom);
  const tell = useEffectEvent(() => {
    const place = placeRef.current;
    point(place && { color: colorAt(bitmap, place.x, place.y), x: place.x });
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
