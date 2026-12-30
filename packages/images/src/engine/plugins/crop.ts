import type { ModuleSettings } from "../module-settings";
import type { Framing, Size } from "../passes/framing";
import type { ParamValues } from "../plugin";
import { defineFramePlugin, valuesOf } from "../plugin";

/** The least that is left of a side, whatever is cut off. */
export const SmallestCrop = 0.02;

const inset = { default: 0, min: 0, max: 1 - SmallestCrop, step: 0.001 };

const params = {
  left: { label: "Crop left", ...inset },
  top: { label: "Crop top", ...inset },
  right: { label: "Crop right", ...inset },
  bottom: { label: "Crop bottom", ...inset },
  angle: { label: "Straighten", default: 0, min: -45, max: 45, step: 0.1 },
  turns: { label: "Quarter turns", default: 0, min: 0, max: 3, step: 1 },
  mirrored: { label: "Mirrored", default: 0, min: 0, max: 1, step: 1 },
} as const;

export type CropParams = ParamValues<typeof params>;

export const cropValues = ({ crop: set }: ModuleSettings): CropParams =>
  valuesOf(params, set);

/** Where a side starts, and how much of it stays. */
function cut(before: number, after: number): readonly [number, number] {
  const start = Math.min(before, 1 - SmallestCrop);
  return [start, Math.max(SmallestCrop, 1 - start - after)];
}

/**
 * How much of a photo of this shape to give up, so that no corner is empty once
 * it has been turned by an angle.
 */
export function straightenZoom({ width, height }: Size, angle: number): number {
  const radians = (Math.abs(angle) * Math.PI) / 180;
  const shape = Math.max(width / height, height / width);
  return Math.cos(radians) + Math.sin(radians) * shape;
}

/**
 * Mirror the photo, turn it clockwise, straighten it, and cut its sides off, in
 * that order. The sides are fractions of the photo as it is by then.
 */
export function frameCrop(photo: Size, values: CropParams): Framing {
  const isSideways = values.turns % 2 === 1;
  const width = isSideways ? photo.height : photo.width;
  const height = isSideways ? photo.width : photo.height;
  const zoom = straightenZoom({ width, height }, values.angle);
  const [left, across] = cut(values.left, values.right);
  const [top, down] = cut(values.top, values.bottom);
  const size = {
    width: (across * width) / zoom,
    height: (down * height) / zoom,
  };

  // To turn the picture clockwise, look it up counterclockwise.
  const radians = (-(values.angle + values.turns * 90) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const flip = values.mirrored === 1 ? -1 : 1;
  // From pixels to a fraction of the photo.
  const x = [(flip * cos) / photo.width, (flip * -sin) / photo.width] as const;
  const y = [sin / photo.height, cos / photo.height] as const;
  const middle = [
    ((left + across / 2 - 0.5) * width) / zoom,
    ((top + down / 2 - 0.5) * height) / zoom,
  ] as const;
  return {
    size: {
      width: Math.max(1, Math.round(size.width)),
      height: Math.max(1, Math.round(size.height)),
    },
    x: [x[0] * size.width, x[1] * size.height],
    y: [y[0] * size.width, y[1] * size.height],
    center: [
      0.5 + x[0] * middle[0] + x[1] * middle[1],
      0.5 + y[0] * middle[0] + y[1] * middle[1],
    ],
  };
}

/** Which part of the photo is shown, and which way up. */
export const crop = defineFramePlugin({
  id: "crop",
  label: "Crop",
  icon: "crop",
  params,
  frame: frameCrop,
});
