import type { CropParams, Size } from "@shikanime-studio/images";
import type { PointerEvent, SVGProps } from "react";
import type { Handle } from "../../lib/crop/crop";
import { Fragment, useRef } from "react";
import { useWords } from "../../i18n/messages";
import { Handles, pullHandle } from "../../lib/crop/crop";

interface CropFrameProps {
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
const nameOf = ({ x, y }: Handle) =>
  [["top", "", "bottom"][y + 1], ["left", "", "right"][x + 1]]
    .filter(Boolean)
    .join("-") || "middle";

/** A shape that pulls at some of the sides. */
function Pull({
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
      data-handle={nameOf(handle)}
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

/** What stays of the photo, to pull at. The sliders beside it do the same. */
export function CropFrame(props: CropFrameProps) {
  const t = useWords();
  const { size, crop } = props;
  const { width, height } = size;
  const [left, top] = [crop.left * width, crop.top * height];
  const right = width - crop.right * width;
  const bottom = height - crop.bottom * height;
  const rest = `M${left},${top}H${right}V${bottom}H${left}Z`;
  const thirds = [1, 2]
    .map((i) => {
      const x = left + ((right - left) * i) / 3;
      const y = top + ((bottom - top) * i) / 3;
      return `M${x},${top}V${bottom}M${left},${y}H${right}`;
    })
    .join("");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={t("crop.frame")}
      className="absolute inset-0 h-full w-full touch-none overflow-visible"
      fill="none"
      stroke="white"
    >
      <path
        d={`M0,0H${width}V${height}H0Z${rest}`}
        fill="black"
        fillOpacity={0.6}
        fillRule="evenodd"
        stroke="none"
      />
      <Pull
        handle={{ x: 0, y: 0 }}
        frame={props}
        d={rest}
        fill="transparent"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={thirds}
        strokeOpacity={0.5}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {Handles.map((handle) => {
        const x = [left, (left + right) / 2, right][handle.x + 1]!;
        const y = [top, (top + bottom) / 2, bottom][handle.y + 1]!;
        return (
          // A dot that is as large on screen whatever the size of the photo,
          // with room around it for a finger.
          <Fragment key={nameOf(handle)}>
            <path
              d={`M${x},${y}h0.01`}
              strokeWidth={14}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
            <Pull
              handle={handle}
              frame={props}
              d={`M${x},${y}h0.01`}
              stroke="transparent"
              strokeWidth={36}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              pointerEvents="stroke"
            />
          </Fragment>
        );
      })}
    </svg>
  );
}
