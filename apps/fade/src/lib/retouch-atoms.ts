import type { Spot } from "@shikanime-studio/images";
import type { ColorReader, SpotTool } from "./retouch";
import type { Point } from "./zoom";
import { frameUvOf, framingOf } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { photoPlaceOf } from "./brush";
import { GlobalLayerId } from "./edits";
import {
  activeEditsAtom,
  editActionAtom,
  isRetouchingAtom,
  overlaysAtom,
} from "./edits-atoms";
import { selectedDrawingAtom } from "./gallery-atoms";
import { plugins } from "./plugins";
import { defaultSpot, newSpot, patchSpot } from "./retouch";

const noSpots: readonly Spot[] = [];

/** The spots of the photo on screen. They belong to the global overlay. */
export const spotsAtom = make((get) => {
  const stack = get(activeEditsAtom)?.edits.draft;
  return stack?.find(({ id }) => id === GlobalLayerId)?.spots ?? noSpots;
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

export const retouchFramingAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return photo && framingOf(get(overlaysAtom), plugins, photo);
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
  /** Heal a place in the frame, as fractions of it. */
  | { readonly _tag: "add"; readonly at: Point }
  | { readonly _tag: "move"; readonly end: "spot" | "source"; readonly to: Point }
  | { readonly _tag: "tool"; readonly patch: Partial<SpotTool> }
  | { readonly _tag: "select"; readonly index: number | null }
  | { readonly _tag: "remove"; readonly index: number }
  | { readonly _tag: "toggle" };

export const retouchActionAtom = writable(
  () => null,
  (ctx, action: RetouchAction) => {
    const photo = ctx.get(selectedDrawingAtom);
    const framing = ctx.get(retouchFramingAtom);
    const spots = ctx.get(spotsAtom);
    const index = ctx.get(selectedSpotAtom);
    const heal = (next: readonly Spot[]) =>
      ctx.set(editActionAtom, { _tag: "heal", spots: next });
    if (!photo || !framing) return;
    switch (action._tag) {
      case "add": {
        const at = photoPlaceOf(framing, action.at);
        const colorAt = readerOf(photo.bitmap, ({ x, y }) =>
          frameUvOf(framing, [x, y]),
        );
        heal([...spots, newSpot(at, ctx.get(spotToolAtom), photo, colorAt)]);
        ctx.set(chosenSpotAtom, spots.length);
        break;
      }
      case "move": {
        if (index === null) return;
        const { x, y } = photoPlaceOf(framing, action.to);
        const patch = action.end === "spot" ? { x, y } : { fromX: x, fromY: y };
        heal(patchSpot(spots, index, patch, photo));
        break;
      }
      case "tool":
        // The next spot is as this one was left.
        ctx.set(toolAtom, { ...ctx.get(toolAtom), ...action.patch });
        if (index !== null) heal(patchSpot(spots, index, action.patch, photo));
        break;
      case "select":
        ctx.set(chosenSpotAtom, action.index);
        break;
      case "remove":
        heal(spots.filter((_, i) => i !== action.index));
        ctx.set(chosenSpotAtom, null);
        break;
      case "toggle":
        ctx.set(isRetouchingAtom, !ctx.get(isRetouchingAtom));
        ctx.set(chosenSpotAtom, null);
        break;
    }
  },
);
