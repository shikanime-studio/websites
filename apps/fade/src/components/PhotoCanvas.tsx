import { useEffect, useRef } from "react";

interface PhotoCanvasProps {
  bitmap: ImageBitmap;
  label: string;
  className?: string;
  onDoubleClick?: () => void;
}

/** Shows a frame. The same frame can be on several canvases. */
export function PhotoCanvas({
  bitmap,
  label,
  className,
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
      role="img"
      aria-label={label}
      className={className}
      onDoubleClick={onDoubleClick}
    />
  );
}
