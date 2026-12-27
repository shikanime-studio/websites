import type { Spot } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import type { ColorReader, SpotTool } from "./retouch";
import { frameUvOf, framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { globalLayerOf } from "../edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  isRetouchingAtom,
  overlaysAtom,
} from "../edits/edits-atoms";
import { photoPlaceOf } from "../masks/brush";
import { selectedDrawingAtom } from "../photos/gallery-atoms";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { defaultSpot, extendStroke, newSpot, patchSpot } from "./retouch";

const noSpots: readonly Spot[] = [];

/** The spots of the photo on screen. They belong to the global overlay. */
export const spotsAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft;
  return (stack && globalLayerOf(stack).spots) ?? noSpots;
});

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
  return index === null ? get(toolAtom) : get(spotsAtom)[index]!;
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
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  return (at) => {
    const [u, v] = toFrame(at);
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return null;
    const first = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
    return [data[first]!, data[first + 1]!, data[first + 2]!];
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
        const colorAt = readerOf(photo.bitmap, ({ x, y }) =>
          frameUvOf(framing, [x, y]),
        );
        change([
          ...spots,
          newSpot(stroke, ctx.get(spotToolAtom), photo, colorAt),
        ]);
        ctx.set(chosenSpotAtom, spots.length);
        break;
      }
      case "move": {
        if (index === null) return;
        const { x, y } = photoPlaceOf(framing, action.to);
        const patch = action.end === "spot" ? { x, y } : { fromX: x, fromY: y };
        change(patchSpot(spots, index, patch, photo));
        break;
      }
      case "tool":
        // The next spot is as this one was left.
        ctx.set(toolAtom, { ...ctx.get(toolAtom), ...action.patch });
        if (index !== null)
          change(patchSpot(spots, index, action.patch, photo));
        break;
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
