/** Left, top, width and height of the photo. */
type Crop = readonly [number, number, number, number];

/**
 * Older cameras do not say which part of their sensor is the photo. Those of
 * one sensor size agree, and this is the size of the photos they take.
 */
const Crops: ReadonlyMap<string, Crop> = new Map([
  ["3880x2608", [4, 8, 3872, 2592]],
  ["4288x2848", [8, 8, 4240, 2832]],
  ["4288x2856", [4, 4, 4272, 2848]],
  ["4288x2858", [8, 6, 4272, 2848]],
  ["4600x3072", [4, 8, 4592, 3056]],
  ["4608x3072", [8, 8, 4592, 3056]],
  ["4928x3276", [4, 6, 4912, 3264]],
  ["4928x3280", [8, 8, 4912, 3264]],
  ["5504x3656", [8, 12, 5456, 3632]],
  ["5504x3672", [12, 12, 5472, 3648]],
  ["6048x4016", [8, 8, 6000, 4000]],
  ["6048x4024", [12, 12, 6000, 4000]],
  ["6080x4048", [12, 8, 6048, 4032]],
  ["7392x4920", [4, 4, 7360, 4912]],
  ["8000x5320", [8, 8, 7952, 5304]],
]);

/** The part of a sensor of this size that is the photo, or all of it. */
export const usualCropOf = (width: number, height: number): Crop =>
  Crops.get(`${width}x${height}`) ?? [0, 0, width, height];
