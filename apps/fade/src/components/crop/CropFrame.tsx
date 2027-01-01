import type { Handle } from "../../lib/crop/crop";
import type { CropFrameProps } from "./CropPull";
import { useWords } from "../../i18n/messages";
import { handleName, Handles } from "../../lib/crop/crop";
import { CropPull } from "./CropPull";

/** The sides of what stays, in pixels of the photo. */
interface Sides {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const sidesOf = ({ size, crop }: CropFrameProps): Sides => ({
  left: crop.left * size.width,
  top: crop.top * size.height,
  right: size.width - crop.right * size.width,
  bottom: size.height - crop.bottom * size.height,
});

const boxPath = ({ left, top, right, bottom }: Sides) =>
  `M${left},${top}H${right}V${bottom}H${left}Z`;

const thirdsPath = ({ left, top, right, bottom }: Sides) =>
  [1, 2]
    .map((i) => {
      const x = left + ((right - left) * i) / 3;
      const y = top + ((bottom - top) * i) / 3;
      return `M${x},${top}V${bottom}M${left},${y}H${right}`;
    })
    .join("");

/** Where on the sides a handle is, or in the middle between them. */
const dotPath = ({ left, top, right, bottom }: Sides, handle: Handle) => {
  const x = [left, (left + right) / 2, right][handle.x + 1]!;
  const y = [top, (top + bottom) / 2, bottom][handle.y + 1]!;
  return `M${x},${y}h0.01`;
};

/** What stays of the photo, to pull at. The sliders beside it do the same. */
export function CropFrame(props: CropFrameProps) {
  const t = useWords();
  const { width, height } = props.size;
  const sides = sidesOf(props);
  const rest = boxPath(sides);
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
      <CropPull
        handle={{ x: 0, y: 0 }}
        frame={props}
        d={rest}
        fill="transparent"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={thirdsPath(sides)}
        strokeOpacity={0.5}
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      {Handles.map((handle) => (
        <Dot
          key={handleName(handle)}
          d={dotPath(sides, handle)}
          frame={props}
          handle={handle}
        />
      ))}
    </svg>
  );
}

/**
 * A dot that is as large on screen whatever the size of the photo, with room
 * around it for a finger.
 */
function Dot({
  d,
  frame,
  handle,
}: {
  d: string;
  frame: CropFrameProps;
  handle: Handle;
}) {
  return (
    <>
      <path
        d={d}
        strokeWidth={14}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />
      <CropPull
        handle={handle}
        frame={frame}
        d={d}
        stroke="transparent"
        strokeWidth={36}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pointerEvents="stroke"
      />
    </>
  );
}
