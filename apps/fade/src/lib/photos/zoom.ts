import type { Size, View } from "@shikanime-studio/images";

/**
 * Looking at a photo from closer by. All lengths are pixels of the screen, so
 * that at a scale of 1 each of them shows one pixel of the photo.
 */
export interface Zoom {
  readonly scale: number;
  /** What is in the middle of the viewport, as fractions of the photo. */
  readonly x: number;
  readonly y: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where the whole photo lies in the viewport, most of it outside. */
export interface Place extends Size {
  readonly left: number;
  readonly top: number;
}

/** The photo, the space it is shown in, and screen pixels in a CSS pixel. */
export interface Stage {
  readonly size: Size;
  readonly viewport: Size;
  readonly ratio: number;
}

export type ZoomAction =
  /** One step closer or further. */
  | { readonly _tag: "in" | "out" }
  /** Between all of the photo and full size. */
  | { readonly _tag: "toggle" }
  | { readonly _tag: "by"; readonly factor: number; readonly at: Point }
  | { readonly _tag: "pan"; readonly x: number; readonly y: number };

const Steps = [0.125, 0.25, 0.5, 1, 2, 4, 8];
export const LargestScale = Steps.at(-1)!;

/** The scale at which all of the photo shows. Small ones are not enlarged. */
export const fitScale = ({ size, viewport, ratio }: Stage): number =>
  Math.min(viewport.width / size.width, viewport.height / size.height, ratio);

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** The middle, moved so that no space is lost beyond an edge. */
const keepIn = (middle: number, length: number, room: number) => {
  if (length <= room) return 0.5;
  const half = room / 2 / length;
  return clamp(middle, half, 1 - half);
};

function settle({ scale, x, y }: Zoom, { size, viewport }: Stage): Zoom {
  return {
    scale,
    x: keepIn(x, size.width * scale, viewport.width),
    y: keepIn(y, size.height * scale, viewport.height),
  };
}

const middleOf = ({ width, height }: Size): Point => ({
  x: width / 2,
  y: height / 2,
});

/** Closer or further, with what is under a point staying there. */
function zoomTo(
  zoom: Zoom | null,
  wanted: number,
  stage: Stage,
  at = middleOf(stage.viewport),
): Zoom | null {
  const { size, viewport } = stage;
  const fit = fitScale(stage);
  const scale = Math.min(wanted, LargestScale);
  if (scale <= fit) return null;
  const from = zoom ? settle(zoom, stage) : { scale: fit, x: 0.5, y: 0.5 };
  const middle = middleOf(viewport);
  const move = (by: number) => by / from.scale - by / scale;
  return settle(
    {
      scale,
      x: from.x + move(at.x - middle.x) / size.width,
      y: from.y + move(at.y - middle.y) / size.height,
    },
    stage,
  );
}

/** What an action makes of a zoom. `null` shows all of the photo. */
export function reduceZoom(
  zoom: Zoom | null,
  action: ZoomAction,
  stage: Stage,
): Zoom | null {
  const fit = fitScale(stage);
  const now = zoom?.scale ?? fit;
  const closer = Steps.find((step) => step > now) ?? LargestScale;
  const further = Steps.filter((step) => step < now).at(-1) ?? 0;
  switch (action._tag) {
    case "in":
      return zoomTo(zoom, closer, stage);
    case "out":
      return zoomTo(zoom, further, stage);
    case "toggle":
      if (zoom) return null;
      return zoomTo(zoom, fit < 1 ? 1 : closer, stage);
    case "by":
      return zoomTo(zoom, now * action.factor, stage, action.at);
    case "pan":
      return (
        zoom &&
        settle(
          {
            scale: now,
            x: zoom.x - action.x / (stage.size.width * now),
            y: zoom.y - action.y / (stage.size.height * now),
          },
          stage,
        )
      );
  }
}

/** On whole pixels, so that at full size none is mixed with its neighbour. */
export function placeOf(zoom: Zoom, stage: Stage): Place {
  const { size, viewport } = stage;
  const { scale, x, y } = settle(zoom, stage);
  const drawn = (length: number) => Math.max(1, Math.round(length * scale));
  const [width, height] = [drawn(size.width), drawn(size.height)];
  return {
    ...{ width, height },
    left: Math.round(viewport.width / 2 - x * width),
    top: Math.round(viewport.height / 2 - y * height),
  };
}

/**
 * What to draw for the viewport. There is nothing to see above full size, so
 * that is where drawing stops and enlarging starts.
 */
export function viewOf(place: Place, scale: number, viewport: Size): View {
  const drawn = Math.min(1, scale);
  const by = drawn / scale;
  return {
    scale: drawn,
    left: -place.left * by,
    top: -place.top * by,
    width: viewport.width * by,
    height: viewport.height * by,
  };
}

/** A place on the screen as the page has it, in its own pixels. */
export const onPage = ({ left, top, width, height }: Place, ratio: number) => ({
  left: left / ratio,
  top: top / ratio,
  width: width / ratio,
  height: height / ratio,
});
