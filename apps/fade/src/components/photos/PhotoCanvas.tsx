import type { DrawWatermark } from "@shikanime-studio/images";
import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";

interface PhotoCanvasProps {
  bitmap: ImageBitmap;
  /** What lies over it in a file. */
  watermark?: DrawWatermark | null;
  /** Without one it only adds to what another canvas shows. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  onDoubleClick?: () => void;
}

/** Shows a frame. The same frame can be on several canvases. */
export function PhotoCanvas({
  bitmap,
  watermark = null,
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
    if (!watermark) return;
    const { canvas, area } = watermark(bitmap);
    context.drawImage(canvas, area.left, area.top);
  }, [bitmap, watermark]);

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
