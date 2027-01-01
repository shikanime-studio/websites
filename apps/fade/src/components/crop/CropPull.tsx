import type { CropParams, Size } from "@shikanime-studio/images";
import type { PointerEvent, SVGProps } from "react";
import type { Handle } from "../../lib/crop/crop";
import { useRef } from "react";
import { handleName, pullHandle } from "../../lib/crop/crop";

export interface CropFrameProps {
  /** The photo it lies over, which is drawn as large as fits. */
  size: Size;
  crop: CropParams;
  ratio: number | null;
  onChange: (crop: Partial<CropParams>) => void;
}

const Cursors: Readonly<Record<string, string>> = {
  "-1,-1": "nwse-resize",
  "1,1": "nwse-resize",
  "1,-1": "nesw-resize",
  "-1,1": "nesw-resize",
  "-1,0": "ew-resize",
  "1,0": "ew-resize",
  "0,-1": "ns-resize",
  "0,1": "ns-resize",
  "0,0": "move",
};

/** A shape that pulls at some of the sides. */
export function CropPull({
  handle,
  frame: { size, crop, ratio, onChange },
  ...path
}: SVGProps<SVGPathElement> & { handle: Handle; frame: CropFrameProps }) {
  const startRef = useRef<{ x: number; y: number; crop: CropParams }>(null);

  /** Where the pointer is, as a fraction of the photo. */
  const at = (event: PointerEvent<SVGPathElement>) => {
    const svg = event.currentTarget.ownerSVGElement!;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM()!.inverse(),
    );
    return { x: x / size.width, y: y / size.height };
  };

  return (
    <path
      {...path}
      data-handle={handleName(handle)}
      style={{ cursor: Cursors[`${handle.x},${handle.y}`] }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        startRef.current = { ...at(event), crop };
      }}
      onPointerMove={(event) => {
        if (!startRef.current) return;
        // From where it was picked up, so that nothing is lost at the edges.
        const { x, y, crop: start } = startRef.current;
        const now = at(event);
        onChange(pullHandle(start, handle, now.x - x, now.y - y, ratio));
      }}
      onLostPointerCapture={() => {
        startRef.current = null;
      }}
    />
  );
}
