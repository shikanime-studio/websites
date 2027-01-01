import type { LensProfile } from "../../codec/sensor/lens-profile";
import type { Overlay } from "../graph/overlay";
import type { LensPlugin, RenderPlugin } from "../plugin";
import { d, std } from "typegpu";
import { decodeSrgb, encodeSrgb } from "../color-math";
import { isActive, paramValues } from "../plugin";

/**
 * Undoes what a lens did to a photo: it bent straight lines, split colors, and
 * left the corners dark. All of it depends only on the distance from the middle
 * of the photo, in which the corners are at 1.
 *
 * Places in the photo, such as those of masks and spots, are places in the photo
 * as it was taken. They stay on what they cover when the correction changes.
 */

/**
 * How much nearer the scene was at the right and at the lower edge than in the
 * middle, as a fraction. That is what makes walls lean in.
 */
export type Lean = readonly [across: number, down: number];

/** What a lens did, by distance from the middle. */
export interface LensModel {
  /** How much further out a place of the scene landed, as a fraction. */
  readonly distortion: (distance: number) => number;
  /** How much further out red and blue landed than green, as a fraction. */
  readonly red: (distance: number) => number;
  readonly blue: (distance: number) => number;
  /** The fraction of the light that arrived. */
  readonly light: (distance: number) => number;
  /** How the camera was held, which is undone before all else. */
  readonly lean?: Lean;
}

/** Steps a correction is tabulated in, from the middle to a corner. */
export const LensSteps = 32;

/**
 * At even steps of distance. `bend` is by distance in the corrected photo: what
 * to multiply it by to get the distance in the photo as it was taken. The others
 * are by distance in the latter.
 */
export interface LensCorrection {
  readonly bend: readonly number[];
  readonly red: readonly number[];
  readonly blue: readonly number[];
  readonly gain: readonly number[];
  /** What turns a step across the photo into a distance. */
  readonly shape: readonly [number, number];
  readonly lean: Lean;
}

interface Sides {
  readonly width: number;
  readonly height: number;
}

/** Along a side of the photo, from its middle: half of it is part of 1. */
export function shapeOf({ width, height }: Sides): readonly [number, number] {
  const diagonal = Math.hypot(width, height);
  return [(2 * width) / diagonal, (2 * height) / diagonal];
}

const steps = Array.from({ length: LensSteps + 1 }, (_, i) => i / LensSteps);

/**
 * How much of the photo as it was taken to show, so that the corrected one fills
 * its frame and loses as little as it can.
 */
function zoomOf({ distortion }: LensModel, photo: Sides): number {
  if (steps.every((at) => distortion(at) === 0)) return 1;
  // The edge of the frame goes from the middle of a side to a corner.
  const nearest = Math.min(...shapeOf(photo)) / 2;
  const edge = steps.map((at) => nearest + (1 - nearest) * at);
  const isFilled = (zoom: number) =>
    edge.every((at) => zoom * (1 + distortion(zoom * at)) <= 1);
  let [least, most] = [0.5, 2];
  for (let i = 0; i < 24; i++) {
    const middle = (least + most) / 2;
    if (isFilled(middle)) least = middle;
    else most = middle;
  }
  return least;
}

const Level: Lean = [0, 0];

/** What is shown of a photo once it doesn't lean, which is no rectangle then. */
export interface LeanFrame {
  /** As `zoomOf`. */
  readonly zoom: number;
  /** How far up it is, as a fraction of the height. */
  readonly rise: number;
}

/**
 * As much as fits. The upper edge of the photo always stays, with heads and
 * roofs, so more is cut off below.
 */
export function frameOfLean([across, down]: Lean): LeanFrame {
  const sides = 1 - Math.abs(across) / 2;
  if (down >= 0) return { zoom: sides - down / 2, rise: 0 };
  // Where the lower corners and the upper edge are both just in the photo.
  const level = sides + down / 2;
  const rise = (Math.sqrt(level ** 2 + 2 * down ** 2) - level) / (-2 * down);
  return { zoom: level - down * rise, rise };
}

/** The correction for a photo of this shape, or none when it changes nothing. */
export function correctionOf(
  model: LensModel,
  photo: Sides,
): LensCorrection | undefined {
  const zoom = zoomOf(model, photo);
  const correction = {
    bend: steps.map((at) => zoom * (1 + model.distortion(zoom * at))),
    red: steps.map((at) => 1 + model.red(at)),
    blue: steps.map((at) => 1 + model.blue(at)),
    gain: steps.map((at) => 1 / model.light(at)),
  };
  const { lean = Level } = model;
  const isNeutral =
    Object.values(correction).every((values) =>
      values.every((value) => value === 1),
    ) && lean.every((value) => value === 0);
  return isNeutral ? undefined : { ...correction, shape: shapeOf(photo), lean };
}

/**
 * A photo was taken with one lens: the lowest overlay with settings for it
 * decides. Without one, the plugin still does what it does by default.
 */
export function lensOf(
  overlays: readonly Overlay[],
  plugins: readonly RenderPlugin[],
  photo: Sides & { readonly lens?: LensProfile | undefined },
): LensCorrection | undefined {
  const plugin = plugins.find(
    (candidate): candidate is LensPlugin => candidate.kind === "lens",
  );
  if (!plugin) return undefined;
  const set = overlays.find(({ modules }) => isActive(plugin, modules));
  const params = paramValues(plugin, set?.modules ?? {});
  return correctionOf(plugin.lens(photo.lens, params), photo);
}

type Pair = readonly [number, number];

/** Between the steps of a table; past a corner it stays as it is there. */
function lookUp(table: readonly number[], distance: number): number {
  const at = Math.min(distance, 1) * LensSteps;
  const index = Math.min(Math.floor(at), LensSteps - 1);
  const [from, to] = [table[index]!, table[index + 1]!];
  return from + (to - from) * (at - index);
}

const distanceOf = ({ shape }: LensCorrection, [x, y]: Pair) =>
  Math.hypot((x - 0.5) * shape[0], (y - 0.5) * shape[1]);

const fromMiddle = ([x, y]: Pair, by: number): Pair => [
  (x - 0.5) * by + 0.5,
  (y - 0.5) * by + 0.5,
];

/** Where a place without the lean was with it. */
function leaning(lean: Lean, [x, y]: Pair): Pair {
  const { zoom, rise } = frameOfLean(lean);
  const [across, down] = [x - 0.5, y - 0.5 - rise];
  const scale = zoom / (1 + lean[0] * across + lean[1] * down);
  return [across * scale + 0.5, down * scale + 0.5];
}

/** Further out than any photo, where the scene would be behind the camera. */
const LeastDepth = 0.05;

/** The place that `leaning` takes to this one. */
function straightened(lean: Lean, at: Pair): Pair {
  const { zoom, rise } = frameOfLean(lean);
  const depth = zoom - lean[0] * (at[0] - 0.5) - lean[1] * (at[1] - 0.5);
  const [x, y] = fromMiddle(at, 1 / Math.max(LeastDepth, depth));
  return [x, y + rise];
}

/** Where in the photo as it was taken a place in the corrected one is. */
export function bend(lens: LensCorrection, at: Pair): Pair {
  const leant = leaning(lens.lean, at);
  return fromMiddle(leant, lookUp(lens.bend, distanceOf(lens, leant)));
}

/** The place that `bend` takes to this one. */
export function unbend(lens: LensCorrection, at: Pair): Pair {
  const distance = distanceOf(lens, at);
  if (distance === 0) return straightened(lens.lean, at);
  let [least, most] = [0, 4 * distance];
  for (let i = 0; i < 40; i++) {
    const middle = (least + most) / 2;
    if (middle * lookUp(lens.bend, middle) < distance) least = middle;
    else most = middle;
  }
  return straightened(lens.lean, fromMiddle(at, least / distance));
}

/** A correction as shaders read it. */
export const LensSchema = d.struct({
  shape: d.vec2f,
  lean: d.vec2f,
  /** As in `LeanFrame`. */
  zoom: d.f32,
  rise: d.f32,
  /** Bend, red, blue and gain. */
  steps: d.arrayOf(d.vec4f, LensSteps + 1),
});
export type ShaderLens = d.Infer<typeof LensSchema>;

/** For a photo of this shape, which may lie on its side. */
export function toShaderLens(
  lens: LensCorrection | undefined,
  photo: Sides,
): ShaderLens {
  const lean = lens?.lean ?? Level;
  return {
    shape: d.vec2f(...shapeOf(photo)),
    lean: d.vec2f(...lean),
    ...frameOfLean(lean),
    steps: steps.map((_, i) =>
      lens
        ? d.vec4f(lens.bend[i]!, lens.red[i]!, lens.blue[i]!, lens.gain[i]!)
        : d.vec4f(1),
    ),
  };
}

const stepAt = (lens: ShaderLens, uv: d.v2f): d.v4f => {
  "use gpu";
  const distance = std.length(uv.sub(0.5).mul(lens.shape));
  const at = std.min(distance, 1) * LensSteps;
  const index = d.u32(std.min(std.floor(at), LensSteps - 1));
  return std.mix(lens.steps[index]!, lens.steps[index + 1]!, at - d.f32(index));
};

/** As `bend`, in a shader, for a photo that stands upright. */
export const bendIn = (lens: ShaderLens, uv: d.v2f): d.v2f => {
  "use gpu";
  const from = uv.sub(d.vec2f(0.5, 0.5 + lens.rise));
  const leant = from.mul(lens.zoom / (1 + std.dot(lens.lean, from)));
  return leant.mul(stepAt(lens, leant.add(0.5)).x).add(0.5);
};

/** Reads the photo as it was taken. */
export type PhotoReader = (uv: d.v2f) => d.v4f;

/**
 * Reads the photo without color fringes and dark corners, at a place in it as it
 * was taken. `read` is called three times, as each color is somewhere else.
 */
export const createLensReader =
  (read: PhotoReader) =>
  (lens: ShaderLens, uv: d.v2f): d.v4f => {
    "use gpu";
    const step = stepAt(lens, uv);
    const from = uv.sub(0.5);
    const seen = read(uv);
    const red = read(from.mul(step.y).add(0.5)).x;
    const blue = read(from.mul(step.z).add(0.5)).z;
    let color = d.vec3f(red, seen.y, blue);
    if (step.w !== 1) {
      color = encodeSrgb(decodeSrgb(color).mul(step.w));
    }
    return d.vec4f(color, seen.w);
  };
