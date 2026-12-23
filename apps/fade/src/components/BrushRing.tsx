import { useAtomValue } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { brushAtom, brushRadiusAtom } from "../lib/brush-atoms";

/** What the brush is about to cover: the outer ring at all, the inner fully. */
export function BrushRing() {
  const ringRef = useRef<HTMLDivElement>(null);
  const radius = useAtomValue(brushRadiusAtom);
  const { softness } = useAtomValue(brushAtom);

  // Follows the pointer without drawing the page again for each move.
  useEffect(() => {
    const ring = ringRef.current;
    const stage = ring?.parentElement;
    if (!ring || !stage) return;
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const { left, top } = stage.getBoundingClientRect();
      ring.style.translate = `${clientX - left}px ${clientY - top}px`;
      ring.style.visibility = "visible";
    };
    const onLeave = () => {
      ring.style.visibility = "hidden";
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const size = ((radius ?? 0) * 2) / devicePixelRatio;
  const inner = size * (1 - softness);
  return (
    <div
      ref={ringRef}
      aria-hidden
      className="pointer-events-none invisible absolute top-0 left-0 text-white mix-blend-difference"
    >
      {[size, inner].map((width, i) => (
        <div
          key={i === 0 ? "outer" : "inner"}
          className={`absolute -translate-1/2 rounded-full border border-current ${i === 0 ? "" : "opacity-50"}`}
          style={{ width, height: width }}
        />
      ))}
    </div>
  );
}
