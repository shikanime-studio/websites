const srgbToXyz = [
  ...[0.4124564, 0.3575761, 0.1804375],
  ...[0.2126729, 0.7151522, 0.072175],
  ...[0.0193339, 0.119192, 0.9503041],
];

/** `a` times `b`, both 3 by 3 and row by row. */
const multiply = (a: readonly number[], b: readonly number[]): number[] =>
  Array.from({ length: 9 }, (_, i) => {
    const row = i - (i % 3);
    const column = i % 3;
    return (
      a[row]! * b[column]! +
      a[row + 1]! * b[column + 3]! +
      a[row + 2]! * b[column + 6]!
    );
  });

function invert(m: readonly number[]): number[] {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = m;
  const determinant =
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    ...[e * i - f * h, c * h - b * i, b * f - c * e],
    ...[f * g - d * i, a * i - c * g, c * d - a * f],
    ...[d * h - e * g, b * g - a * h, a * e - b * d],
  ].map((value) => value / determinant);
}

/**
 * White-balanced camera colors to linear sRGB, row by row, out of XYZ under
 * daylight (D65) to camera colors. Each row adds up to 1, so what the white
 * balance made gray stays gray.
 */
export function cameraToSrgb(xyzToCamera: readonly number[]): number[] {
  const srgbToCamera = multiply(xyzToCamera, srgbToXyz);
  const balanced = srgbToCamera.map((value, i) => {
    const row = i - (i % 3);
    const sum =
      srgbToCamera[row]! + srgbToCamera[row + 1]! + srgbToCamera[row + 2]!;
    return value / sum;
  });
  return invert(balanced);
}
