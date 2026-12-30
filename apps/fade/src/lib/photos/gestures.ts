import type { Point, ZoomAction } from "./zoom";

/** Where a pointer is on the page, as events of the browser tell it. */
export interface OnPage {
  readonly clientX: number;
  readonly clientY: number;
}

/** A step of the wheel makes the photo about a fifth larger. */
const WheelSpeed = 0.002;
/** Browsers report a wheel in lines or in pixels. */
const LineHeight = 16;
/** Part of the viewport that an arrow key moves by. */
const KeyStep = 0.1;
const KeyMoves: ReadonlyMap<string, readonly [number, number]> = new Map([
  ["ArrowLeft", [1, 0]],
  ["ArrowRight", [-1, 0]],
  ["ArrowUp", [0, 1]],
  ["ArrowDown", [0, -1]],
]);
/** How far a pointer may slip, in pixels of the page, and still be a click. */
const ClickSlack = 4;
/** How far a finger has to go across, in pixels of the page, to turn a photo. */
const SwipeDistance = 60;

/** Where a pointer is in an element, in pixels of the screen. */
export function pointIn(element: Element, { clientX, clientY }: OnPage): Point {
  const { left, top } = element.getBoundingClientRect();
  return {
    x: (clientX - left) * devicePixelRatio,
    y: (clientY - top) * devicePixelRatio,
  };
}

/** Where a pointer went over the photo of a stage, as fractions of it. */
export function placesIn(stage: Element, event: PointerEvent): Point[] {
  const photo = stage.querySelector("canvas")!.getBoundingClientRect();
  // The browser tells of several moves at once, and a curve needs them all.
  const moves = event.getCoalescedEvents?.() ?? [];
  return (moves.length > 0 ? moves : [event]).map(({ clientX, clientY }) => ({
    x: (clientX - photo.left) / photo.width,
    y: (clientY - photo.top) / photo.height,
  }));
}

export const isOnPhoto = ({ x, y }: Point) =>
  Math.min(x, y) >= 0 && Math.max(x, y) <= 1;

/** Whether a pointer went too far to still be a click. */
export const hasSlipped = (from: OnPage, to: OnPage) =>
  Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) > ClickSlack;

/** The middle of some pointers, and how far the first two are apart. */
function gripOf([first, second = first]: readonly Point[]) {
  if (!first || !second) return null;
  return {
    at: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    apart: Math.hypot(first.x - second.x, first.y - second.y),
  };
}

/**
 * What pointers do to the zoom by going from some places to others.
 * `isWholeFree` is whether they also move a photo that shows whole.
 */
export function dragOf(
  isWholeFree: boolean,
  before: readonly Point[],
  after: readonly Point[],
): ZoomAction[] {
  const [from, to] = [gripOf(before), gripOf(after)];
  if (!from || !to) return [];
  const move: ZoomAction = {
    _tag: "move",
    isWholeFree,
    x: to.at.x - from.at.x,
    y: to.at.y - from.at.y,
  };
  if (from.apart === 0 || to.apart === 0) return [move];
  return [move, { _tag: "by", factor: to.apart / from.apart, at: to.at }];
}

/** Which photo a finger asks for by sweeping over the one that shows. */
export function swipeOf(from: OnPage, to: OnPage): "next" | "previous" | null {
  const across = to.clientX - from.clientX;
  const down = Math.abs(to.clientY - from.clientY);
  if (Math.abs(across) < Math.max(SwipeDistance, 2 * down)) return null;
  return across < 0 ? "next" : "previous";
}

/** What the wheel does to the zoom, with the pointer at a place. */
export function wheelOf(
  event: Pick<
    WheelEvent,
    "ctrlKey" | "deltaMode" | "deltaX" | "deltaY" | "metaKey"
  >,
  at: Point,
): ZoomAction {
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LineHeight : 1;
  const [x, y] = [event.deltaX * unit, event.deltaY * unit];
  // A pinch on a trackpad arrives as a wheel with the control key.
  return event.ctrlKey || event.metaKey
    ? { _tag: "by", factor: Math.exp(-y * WheelSpeed), at }
    : { _tag: "pan", x: -x * devicePixelRatio, y: -y * devicePixelRatio };
}

/** What a key does to the zoom, in an element of a size. */
export function keyOf(
  key: string,
  { clientWidth, clientHeight }: Pick<Element, "clientHeight" | "clientWidth">,
): ZoomAction | null {
  const move = KeyMoves.get(key);
  if (!move) return null;
  const by = KeyStep * devicePixelRatio;
  return {
    _tag: "pan",
    x: move[0] * clientWidth * by,
    y: move[1] * clientHeight * by,
  };
}
