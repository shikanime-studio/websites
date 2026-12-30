import type { Size, View } from "@shikanime-studio/images";
import * as Num from "effect/Number";

/**
 * Looking at a photo from closer by. All lengths are pixels of the screen, so
 * that at a scale of 1 each of them shows one pixel of the photo.
 */
export interface Zoom {
  readonly scale: number;
  /** What is in the middle of the viewport, as fractions of the photo. */
  readonly x: number;
  readonly y: number;
  readonly reach: Reach;
}

/**
 * How far the photo can be moved: until its edge meets that of the viewport, or
 * until its edge is in the middle, which only a drag does.
 */
export type Reach = "edge" | "middle";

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
  /** By as much as the wheel or the keys go. */
  | { readonly _tag: "pan"; readonly x: number; readonly y: number }
  /** By as much as pointers drag it, past its edges too. */
  | {
      readonly _tag: "move";
      readonly x: number;
      readonly y: number;
      /** Whether it also moves a photo that shows whole. */
      readonly isWholeFree: boolean;
    };

const Steps = [0.125, 0.25, 0.5, 1, 2, 4, 8];
export const LargestScale = Steps.at(-1)!;

/** The scale at which all of the photo shows. Small ones are not enlarged. */
export const fitScale = ({ size, viewport, ratio }: Stage): number =>
  Math.min(viewport.width / size.width, viewport.height / size.height, ratio);

/** All of the photo, in the middle. */
export const wholeOf = (stage: Stage): Zoom => ({
  scale: fitScale(stage),
  ...{ x: 0.5, y: 0.5, reach: "edge" },
});

/** Whether a zoom shows no more than all of the photo, where it always is. */
export const isWhole = ({ scale, reach }: Zoom, stage: Stage): boolean => {
  const fit = fitScale(stage);
  return reach === "edge" ? scale <= fit : scale < fit;
};

/** The middle, moved so that no space is lost beyond an edge. */
const keepIn = (middle: number, length: number, room: number) => {
  if (length <= room) return 0.5;
  const half = room / 2 / length;
  return Num.clamp(middle, { minimum: half, maximum: 1 - half });
};

function settle(zoom: Zoom, { size, viewport }: Stage): Zoom {
  const { scale, x, y, reach } = zoom;
  if (reach === "middle") {
    const inPhoto = Num.clamp({ minimum: 0, maximum: 1 });
    return { ...zoom, x: inPhoto(x), y: inPhoto(y) };
  }
  return {
    ...{ scale, reach },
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
  const from = zoom ? settle(zoom, stage) : wholeOf(stage);
  const { reach } = from;
  const scale = Math.min(wanted, LargestScale);
  if (isWhole({ ...from, scale }, stage)) return null;
  const middle = middleOf(viewport);
  const move = (by: number) => by / from.scale - by / scale;
  return settle(
    {
      ...{ scale, reach },
      x: from.x + move(at.x - middle.x) / size.width,
      y: from.y + move(at.y - middle.y) / size.height,
    },
    stage,
  );
}

/** The photo by some pixels of the screen further. */
const panned = (zoom: Zoom, by: Point, stage: Stage): Zoom =>
  settle(
    {
      ...zoom,
      x: zoom.x - by.x / (stage.size.width * zoom.scale),
      y: zoom.y - by.y / (stage.size.height * zoom.scale),
    },
    stage,
  );

/** Between where it was and the edges, for what doesn't go past them. */
function upToEdges(moved: Zoom, from: Zoom, stage: Stage): Zoom {
  const edges = settle({ ...moved, reach: "edge" }, stage);
  const keep = (to: number, was: number, edge: number) =>
    Num.clamp(to, {
      minimum: Math.min(was, edge),
      maximum: Math.max(was, edge),
    });
  return {
    ...moved,
    x: keep(moved.x, from.x, edges.x),
    y: keep(moved.y, from.y, edges.y),
  };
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
      return zoom && upToEdges(panned(zoom, action, stage), zoom, stage);
    case "move": {
      const shown = zoom && !isWhole(zoom, stage) ? zoom : null;
      if (!shown && !action.isWholeFree) return null;
      const from = shown ?? wholeOf(stage);
      return panned({ ...from, reach: "middle" }, action, stage);
    }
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
