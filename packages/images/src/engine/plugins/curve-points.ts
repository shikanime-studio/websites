/**
 * A curve through points that can be anywhere, as numbers. Shaders are given
 * the points in order with a slope for each, and only fill in between them.
 */

/** Where a point is, both from 0 to 1. */
export interface CurvePoint {
  readonly x: number;
  readonly y: number;
}

export interface SlopedPoint extends CurvePoint {
  readonly slope: number;
}

/** Closer than this from left to right, two points would make a step. */
export const ClosestPoints = 0.01;

/** From left to right, without any that stand on the one before. */
export function inOrder<P extends CurvePoint>(points: readonly P[]): P[] {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const kept: P[] = [];
  for (const point of sorted) {
    const last = kept.at(-1);
    // A hair less, as places are sums of hundredths.
    if (!last || point.x - last.x >= ClosestPoints - 1e-6) kept.push(point);
  }
  return kept;
}

/**
 * The slopes at which a curve through the points bends evenly, also in the
 * points: a natural cubic spline. `rises` are the slopes of straight lines.
 */
function evenSlopes(widths: readonly number[], rises: readonly number[]) {
  const count = rises.length + 1;
  // Each point ties its slope to those beside it: before, own, after = sum.
  const rows = Array.from({ length: count }, (_, i) => {
    const [before, after] = [widths[i - 1], widths[i]];
    if (before === undefined) return [0, 2, 1, 3 * rises[0]!] as const;
    if (after === undefined) return [1, 2, 0, 3 * rises[i - 1]!] as const;
    const sum = 3 * (after * rises[i - 1]! + before * rises[i]!);
    return [after, 2 * (before + after), before, sum] as const;
  });
  const [ratios, sums]: [number[], number[]] = [[], []];
  rows.forEach(([before, own, after, sum], i) => {
    const left = own - before * (ratios[i - 1] ?? 0);
    ratios.push(after / left);
    sums.push((sum - before * (sums[i - 1] ?? 0)) / left);
  });
  const slopes: number[] = [];
  for (let i = count - 1; i >= 0; i--) {
    slopes[i] = sums[i]! - ratios[i]! * (slopes[i + 1] ?? 0);
  }
  return slopes;
}

/**
 * As even as `evenSlopes`, but where the points only go up, so does the curve:
 * a light tone never becomes darker than one that was darker. Expects points
 * that are `inOrder`.
 */
export function withSlopes(points: readonly CurvePoint[]): SlopedPoint[] {
  if (points.length < 2) return points.map((point) => ({ ...point, slope: 0 }));
  const steps = points.slice(1).map((point, i) => {
    const { x, y } = points[i]!;
    return { width: point.x - x, rise: (point.y - y) / (point.x - x) };
  });
  const rises = steps.map(({ rise }) => rise);
  const slopes = evenSlopes(
    steps.map(({ width }) => width),
    rises,
  );
  return points.map((point, i) => {
    const [before = rises[0]!, after = rises.at(-1)!] = [
      rises[i - 1],
      rises[i],
    ];
    // Three times the flatter side is as steep as it can be without turning.
    const most = 3 * Math.min(Math.abs(before), Math.abs(after));
    const isRising = before >= 0 && after >= 0;
    const isFalling = before <= 0 && after <= 0;
    const slope = Math.min(
      isFalling ? 0 : most,
      Math.max(isRising ? 0 : -most, slopes[i]!),
    );
    return { ...point, slope };
  });
}

/** The curve from each point to the next, and level before and after them. */
export function heightAt(points: readonly SlopedPoint[], x: number): number {
  const next = points.findIndex((point) => point.x >= x);
  if (next <= 0) return (next === 0 ? points[0] : points.at(-1))?.y ?? 0;
  const [from, to] = [points[next - 1]!, points[next]!];
  const width = to.x - from.x;
  const t = (x - from.x) / width;
  const straight = from.y + (to.y - from.y) * t * t * (3 - 2 * t);
  return straight + width * t * (1 - t) * (from.slope * (1 - t) - to.slope * t);
}
