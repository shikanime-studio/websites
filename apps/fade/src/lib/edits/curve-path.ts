/** How a curve is drawn, 100 wide, from the bottom left corner. */

const Steps = 128;

/** The line of a curve, and whether it is just the diagonal. */
export function curvePath(at: (x: number) => number, high = 100) {
  const heights = Array.from({ length: Steps + 1 }, (_, i) => at(i / Steps));
  const places = heights.map(
    (y, i) => `${(i / Steps) * 100},${((1 - y) * high).toFixed(2)}`,
  );
  return {
    path: `M${places.join(" L")}`,
    isLine: heights.every((y, i) => Math.abs(y - i / Steps) < 1e-4),
  };
}

/**
 * How often each level is in the photo, as a shape under a curve. It is as high
 * as a share of the plot. The root of each count is drawn, as a few levels are
 * most of many photos, and the others would be flat beside them.
 */
export function levelsPath(counts: readonly number[], share: number) {
  const most = Math.max(...counts);
  if (!(most > 0)) return "";
  const places = counts.map((count, i) => {
    const y = 100 - Math.sqrt(count / most) * share * 100;
    return `L${((i / (counts.length - 1)) * 100).toFixed(2)},${y.toFixed(2)}`;
  });
  return `M0,100 ${places.join(" ")} L100,100 Z`;
}
