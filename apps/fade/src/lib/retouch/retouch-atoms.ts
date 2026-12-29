import type { Spot } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import type { ColorReader, SpotTool } from "./retouch";
import { frameUvOf, framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  editActionAtom,
  isRetouchingAtom,
  overlaysAtom,
} from "../edits/edits-atoms";
import { photoPlaceOf } from "../masks/brush";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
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

export const retouchFramingAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return photo && framingOf(get(overlaysAtom), get(pluginsAtom), photo);
});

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

export const retouchActionAtom = writable(
  () => null,
  (ctx, action: RetouchAction) => {
    // The tool can be put away while the next photo is still loading.
    if (action._tag === "toggle") {
      ctx.set(isRetouchingAtom, !ctx.get(isRetouchingAtom));
      ctx.set(chosenSpotAtom, null);
      ctx.set(strokeAtom, null);
      return;
    }
    const photo = ctx.get(selectedDrawingAtom);
    const framing = ctx.get(retouchFramingAtom);
    const spots = ctx.get(spotsAtom);
    const index = ctx.get(selectedSpotAtom);
    const change = (next: readonly Spot[]) =>
      ctx.set(editActionAtom, { _tag: "heal", spots: next });
    if (!photo || !framing) return;
    switch (action._tag) {
      case "start":
        ctx.set(strokeAtom, [photoPlaceOf(framing, action.at)]);
        break;
      case "paint": {
        const stroke = ctx.get(strokeAtom);
        if (!stroke) return;
        const { size } = ctx.get(spotToolAtom);
        const places = action.to.map((to) => photoPlaceOf(framing, to));
        ctx.set(strokeAtom, extendStroke(stroke, places, size, photo));
        break;
      }
      case "cancel":
        ctx.set(strokeAtom, null);
        break;
      case "heal": {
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
        change([
          ...spots,
          newSpot(stroke, { size, clone: kind === "copy" }, photo, colorAt),
        ]);
        ctx.set(chosenSpotAtom, spots.length);
        break;
      }
      case "move": {
        // What covers a removed object was found for where it is.
        if (index === null || spots[index]!.fill) return;
        const { x, y } = photoPlaceOf(framing, action.to);
        const patch = action.end === "spot" ? { x, y } : { fromX: x, fromY: y };
        change(patchSpot(spots, index, patch, photo));
        break;
      }
      case "tool": {
        // The next spot is as this one was left.
        const tool = { ...ctx.get(spotToolAtom), ...action.patch };
        ctx.set(toolAtom, tool);
        if (index === null) return;
        const isRemoval = Boolean(spots[index]!.fill) || tool.kind === "remove";
        // A removed object stays as it was found: this is for the next one.
        if (isRemoval) ctx.set(chosenSpotAtom, null);
        else {
          const patch = { size: tool.size, clone: tool.kind === "copy" };
          change(patchSpot(spots, index, patch, photo));
        }
        break;
      }
      case "select":
        ctx.set(chosenSpotAtom, action.index);
        break;
      case "remove":
        change(spots.filter((_, i) => i !== action.index));
        ctx.set(chosenSpotAtom, null);
        break;
    }
  },
);
