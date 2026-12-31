import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { isBrushOverPhotoAtom } from "../../lib/edits/edits-atoms";
import { shownHeightAtom } from "../../lib/photos/zoom-atoms";

interface BrushRingProps {
  /** Radius, as a fraction of the photo's height. */
  size: number;
  softness: number;
}

/** What the brush is about to cover: the outer ring at all, the inner fully. */
export function BrushRing({ size, softness }: BrushRingProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const height = useAtomValue(shownHeightAtom);
  const setIsOver = useAtomSet(isBrushOverPhotoAtom);

  // Follows the pointer without drawing the page again for each move.
  useEffect(() => {
    const ring = ringRef.current;
    const stage = ring?.parentElement;
    if (!ring || !stage) return;
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const { left, top } = stage.getBoundingClientRect();
      ring.style.translate = `${clientX - left}px ${clientY - top}px`;
      ring.style.visibility = "visible";
      setIsOver(true);
    };
    const onLeave = () => {
      ring.style.visibility = "hidden";
      setIsOver(false);
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      setIsOver(false);
    };
  }, [setIsOver]);

  const outer = (size * height * 2) / devicePixelRatio;
  const inner = outer * (1 - softness);
  return (
    <div
      ref={ringRef}
      aria-hidden
      className="pointer-events-none invisible absolute top-0 left-0 text-white mix-blend-difference"
    >
      {[outer, inner].map((width, i) => (
        <div
          key={i === 0 ? "outer" : "inner"}
          className={`absolute -translate-1/2 rounded-full border border-current ${i === 0 ? "" : "opacity-50"}`}
          style={{ width, height: width }}
        />
      ))}
    </div>
  );
}
