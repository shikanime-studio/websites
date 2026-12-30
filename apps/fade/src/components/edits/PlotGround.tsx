import type { Ground } from "@shikanime-studio/images";
import { useEffect, useRef } from "react";
import { groundPixels } from "../../lib/edits/plot-ground";

/** Six hues, ten steps from each to the next. The browser smooths the rest. */
const Width = 60;
const Height = 24;

/**
 * The colors that a curve leads to, behind it. They are drawn once, and not
 * while a point is dragged. They stay dark enough for what is on top.
 */
export function PlotGround({ ground }: { ground: Ground }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const pixels = groundPixels(ground, Width, Height);
    ref.current
      ?.getContext("2d")
      ?.putImageData(new ImageData(pixels, Width, Height), 0, 0);
  }, [ground]);
  return (
    <canvas
      ref={ref}
      aria-hidden
      data-ground
      width={Width}
      height={Height}
      className="pointer-events-none absolute inset-0 size-full opacity-45"
    />
  );
}
