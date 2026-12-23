import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";

interface PhotoCanvasProps {
  bitmap: ImageBitmap;
  /** Without one it only adds to what another canvas shows. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  onDoubleClick?: () => void;
}

/** Shows a frame. The same frame can be on several canvases. */
export function PhotoCanvas({
  bitmap,
  label,
  className,
  style,
  onDoubleClick,
}: PhotoCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    context.canvas.width = bitmap.width;
    context.canvas.height = bitmap.height;
    context.drawImage(bitmap, 0, 0);
  }, [bitmap]);

  return (
    <canvas
      ref={ref}
      role={label && "img"}
      aria-label={label}
      aria-hidden={!label}
      style={style}
      className={className}
      onDoubleClick={onDoubleClick}
    />
  );
}
