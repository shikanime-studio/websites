import { make } from "effect/reactivity/Atom";

/** A place on a photo, in parts of its box from 0 to 1. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** How much larger photos are up close. */
export const Closeness = 3;

export const Middle: Spot = { x: 0.5, y: 0.5 };

const within = (part: number) => Math.min(1, Math.max(0, part));

/** Where a drag leads, as the photo follows the finger. */
export const draggedTo = (
  { x, y }: Spot,
  moved: { readonly x: number; readonly y: number },
  box: { readonly width: number; readonly height: number },
): Spot => ({
  x: within(x - moved.x / (box.width * (Closeness - 1))),
  y: within(y - moved.y / (box.height * (Closeness - 1))),
});

/**
 * What is looked at up close, or nothing for whole photos. All photos on screen
 * show the same spot, so that their sharpness can be told apart.
 */
export const closeSpotAtom = make<Spot | null>(null);
