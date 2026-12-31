import type { Point } from "../photos/zoom";

/** Which way each arrow key goes. */
const Ways: ReadonlyMap<string, Point> = new Map([
  ["ArrowLeft", { x: -1, y: 0 }],
  ["ArrowRight", { x: 1, y: 0 }],
  ["ArrowUp", { x: 0, y: -1 }],
  ["ArrowDown", { x: 0, y: 1 }],
]);

/** One step, as a fraction of the photo, and one with Shift. */
const Near = 0.005;
const Far = 0.05;

const inPhoto = (at: number) => Math.min(1, Math.max(0, at));

/**
 * Where an arrow key takes something on the photo, from a place in fractions of
 * it. Nothing for the other keys.
 */
export function keyStep(
  { key, shiftKey }: { readonly key: string; readonly shiftKey: boolean },
  { x, y }: Point,
): Point | undefined {
  const way = Ways.get(key);
  if (!way) return undefined;
  const by = shiftKey ? Far : Near;
  return { x: inPhoto(x + way.x * by), y: inPhoto(y + way.y * by) };
}
