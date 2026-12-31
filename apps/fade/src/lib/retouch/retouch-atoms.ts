import type { Spot } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import type { ColorReader, SpotTool } from "./retouch";
import { frameUvOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { editActionAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { photoPlaceOf } from "../masks/brush";
import { shownFramingAtom } from "../photos/framing-atoms";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pictureOf } from "./picture";
import { removeObjectAtom } from "./removal-atoms";
import {
  colorsOf,
  defaultSpot,
  extendStroke,
  kindOf,
  newSpot,
  patchSpot,
  shapeOf,
} from "./retouch";
import { spotsAtom } from "./spots-atom";

const toolAtom = keepAlive(make<SpotTool>(defaultSpot));
const chosenSpotAtom = keepAlive(make<number | null>(null));

/** Which spot the panel changes, if any. */
export const selectedSpotAtom = make((get) => {
  const index = get(chosenSpotAtom);
  return index !== null && index < get(spotsAtom).length ? index : null;
});

/** The size and kind of the selected spot, or of the next one. */
export const spotToolAtom = make((get): SpotTool => {
  const index = get(selectedSpotAtom);
  if (index === null) return get(toolAtom);
  const spot = get(spotsAtom)[index]!;
  return { size: spot.size, kind: kindOf(spot) };
});

const strokeAtom = keepAlive(make<readonly [Point, ...Point[]] | null>(null));

/** Where in the photo a stroke has gone, until it is healed. */
export const healStrokeAtom = make((get) => get(strokeAtom));

/** Reads the photo as it is on screen, by place in the whole photo. */
function readerOf(
  bitmap: ImageBitmap,
  toFrame: (at: Point) => readonly [number, number],
): ColorReader {
  const colorAt = colorsOf(pictureOf(bitmap));
  return (at) => {
    const [x, y] = toFrame(at);
    return colorAt({ x, y });
  };
}

export type RetouchAction =
  /** Paint over places in the frame, as fractions of it. */
  | { readonly _tag: "start"; readonly at: Point }
  | { readonly _tag: "paint"; readonly to: readonly Point[] }
  /** Heal what was painted over. */
  | { readonly _tag: "heal" }
  /** It was the first finger of a pinch. */
  | { readonly _tag: "cancel" }
  | {
      readonly _tag: "move";
      readonly end: "spot" | "source";
      readonly to: Point;
    }
  | { readonly _tag: "tool"; readonly patch: Partial<SpotTool> }
  | { readonly _tag: "select"; readonly index: number | null }
  | { readonly _tag: "remove"; readonly index: number }
  | { readonly _tag: "toggle" };

type Context = Parameters<
  Parameters<typeof writable<null, RetouchAction>>[1]
>[0];

/** What there is to retouch on, once the photo is there. */
function sceneOf(ctx: Context) {
  const photo = ctx.get(selectedDrawingAtom);
  const framing = ctx.get(shownFramingAtom);
  const spots = ctx.get(spotsAtom);
  const index = ctx.get(selectedSpotAtom);
  return photo && framing ? { photo, framing, spots, index } : null;
}
type Scene = NonNullable<ReturnType<typeof sceneOf>>;

const change = (ctx: Context, spots: readonly Spot[]) =>
  ctx.set(editActionAtom, { _tag: "heal", spots });

function paint(
  ctx: Context,
  { photo, framing }: Scene,
  { to }: Extract<RetouchAction, { _tag: "paint" }>,
) {
  const stroke = ctx.get(strokeAtom);
  if (!stroke) return;
  const { size } = ctx.get(spotToolAtom);
  const places = to.map((at) => photoPlaceOf(framing, at));
  ctx.set(strokeAtom, extendStroke(stroke, places, size, photo));
}

function heal(ctx: Context, { photo, framing, spots }: Scene) {
  const stroke = ctx.get(strokeAtom);
  if (!stroke) return;
  ctx.set(strokeAtom, null);
  const { size, kind } = ctx.get(spotToolAtom);
  if (kind === "remove") {
    ctx.set(removeObjectAtom, shapeOf(stroke, size, photo));
    return;
  }
  const colorAt = readerOf(photo.bitmap, ({ x, y }) =>
    frameUvOf(framing, [x, y]),
  );
  const spot = newSpot(
    stroke,
    { size, clone: kind === "copy" },
    photo,
    colorAt,
  );
  change(ctx, [...spots, spot]);
  ctx.set(chosenSpotAtom, spots.length);
}

function move(
  ctx: Context,
  { photo, framing, spots, index }: Scene,
  { end, to }: Extract<RetouchAction, { _tag: "move" }>,
) {
  // What covers a removed object was found for where it is.
  if (index === null || spots[index]!.fill) return;
  const { x, y } = photoPlaceOf(framing, to);
  const patch = end === "spot" ? { x, y } : { fromX: x, fromY: y };
  change(ctx, patchSpot(spots, index, patch, photo));
}

function setTool(
  ctx: Context,
  { photo, spots, index }: Scene,
  patch: Partial<SpotTool>,
) {
  // The next spot is as this one was left.
  const tool = { ...ctx.get(spotToolAtom), ...patch };
  ctx.set(toolAtom, tool);
  if (index === null) return;
  // A removed object stays as it was found: this is for the next one.
  if (spots[index]!.fill || tool.kind === "remove") {
    ctx.set(chosenSpotAtom, null);
    return;
  }
  const left = { size: tool.size, clone: tool.kind === "copy" };
  change(ctx, patchSpot(spots, index, left, photo));
}

/** Takes up the tool, or puts it away. */
function toggle(ctx: Context) {
  ctx.set(isRetouchingAtom, !ctx.get(isRetouchingAtom));
  ctx.set(chosenSpotAtom, null);
  ctx.set(strokeAtom, null);
}

export const retouchActionAtom = writable(
  () => null,
  (ctx, action: RetouchAction) => {
    // The tool can be put away while the next photo is still loading.
    if (action._tag === "toggle") return toggle(ctx);
    const scene = sceneOf(ctx);
    if (!scene) return;
    switch (action._tag) {
      case "start":
        ctx.set(strokeAtom, [photoPlaceOf(scene.framing, action.at)]);
        break;
      case "paint":
        return paint(ctx, scene, action);
      case "cancel":
        ctx.set(strokeAtom, null);
        break;
      case "heal":
        return heal(ctx, scene);
      case "move":
        return move(ctx, scene, action);
      case "tool":
        return setTool(ctx, scene, action.patch);
      case "select":
        ctx.set(chosenSpotAtom, action.index);
        break;
      case "remove":
        change(
          ctx,
          scene.spots.filter((_, i) => i !== action.index),
        );
        ctx.set(chosenSpotAtom, null);
        break;
    }
  },
);
