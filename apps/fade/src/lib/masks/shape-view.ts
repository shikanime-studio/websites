import type { Framing, Size } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import { frameUvOf } from "@shikanime-studio/images";

/** What it takes to draw shapes of the photo over its frame, and pull at them. */
export interface ShapeView {
  readonly framing: Framing;
  /** Of the photo: its width for each of its height. */
  readonly aspect: number;
  /** The frame as it is on screen, and how many of its pixels the page has. */
  readonly drawn: Size;
  readonly ratio: number;
}

/** Where a place of the photo is in its frame, as fractions of that. */
export function inFrame({ framing }: ShapeView, { x, y }: Point): Point {
  const [across, down] = frameUvOf(framing, [x, y]);
  return { x: across, y: down };
}

/** The same in pixels of the screen, from the corner of the frame. */
export function onScreen(view: ShapeView, at: Point): Point {
  const { x, y } = inFrame(view, at);
  return { x: x * view.drawn.width, y: y * view.drawn.height };
}

/** A place on the way from one to another, and as far beyond it. */
export function beyond(from: Point, to: Point, by: number): Point {
  const [across, down] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(across, down);
  // Up, when they are the same place, or so close that no way can be told.
  if (length < 1e-9) return { x: to.x, y: to.y - by };
  return {
    x: to.x + (across / length) * by,
    y: to.y + (down / length) * by,
  };
}
