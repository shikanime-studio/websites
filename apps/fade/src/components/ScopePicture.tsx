import { useEffect, useRef } from "react";

interface ScopePictureProps {
  label: string;
  /**
   * Its pixels. Not as a prop: React in development goes through every entry of
   * an array to say what changed, which takes longer than to draw it.
   */
  paint: () => Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** The pixels of a scope, as large as the space for them. */
export function ScopePicture({
  label,
  paint,
  width,
  height,
}: ScopePictureProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext("2d");
    context?.putImageData(new ImageData(paint(), width, height), 0, 0);
  }, [height, paint, width]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      width={width}
      height={height}
      className="absolute inset-0 h-full w-full"
    />
  );
}
