import type { Graph } from "./graph/graph";
import type { Step } from "./graph/plan";
import type { Framing, Size } from "./passes/framing";
import type { RenderPlugin } from "./plugin";
import { Schema } from "effect";
import { overlaysOf } from "./graph/graph";
import { planSteps } from "./graph/plan";
import { paramValues } from "./plugin";

/** Drawing only what is looked at of a photo that is larger than the screen. */

/** A rectangle of a drawing, in its pixels. */
export interface Area extends Size {
  readonly left: number;
  readonly top: number;
}

/** A part of the frame, with the frame drawn at `scale`: 1 is full size. */
export const ViewSchema = Schema.Struct({
  scale: Schema.Finite,
  left: Schema.Finite,
  top: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
});
export type View = typeof ViewSchema.Type;

/** How many pixels a photo or a part of it takes at a scale, at least one. */
export const scaleSize = ({ width, height }: Size, scale: number): Size => ({
  width: Math.max(1, Math.round(width * scale)),
  height: Math.max(1, Math.round(height * scale)),
});

/** The whole pixels that touch an area, as far as they are in the drawing. */
export function clampArea(
  { left, top, width, height }: Area,
  whole: Size,
): Area {
  const within = (value: number, most: number) =>
    Math.min(Math.max(value, 0), most);
  const x = within(Math.floor(left), whole.width - 1);
  const y = within(Math.floor(top), whole.height - 1);
  return {
    left: x,
    top: y,
    width: within(Math.ceil(left + width), whole.width) - x || 1,
    height: within(Math.ceil(top + height), whole.height) - y || 1,
  };
}

export const growArea = (
  { left, top, width, height }: Area,
  by: Size,
  whole: Size,
): Area => {
  const [x, y] = [Math.min(by.width, left), Math.min(by.height, top)];
  return clampArea(
    {
      left: left - x,
      top: top - y,
      width: x + width + Math.min(by.width, whole.width),
      height: y + height + Math.min(by.height, whole.height),
    },
    whole,
  );
};

/**
 * How far around a pixel the overlays look. Each pass looks at what the one
 * before it made, so that they add up. Branches start from the same picture, so
 * the one that looks furthest counts.
 */
export function reachOf(
  graph: Graph,
  plugins: readonly RenderPlugin[],
  drawn: { readonly photo: Size; readonly scale: number },
): Size {
  const overlays = overlaysOf(graph);
  const reachOfSteps = (steps: readonly Step[]): Size => {
    let [width, height] = [0, 0];
    const add = (reach: Size | undefined) => {
      width += reach?.width ?? Infinity;
      height += reach?.height ?? Infinity;
    };
    for (const step of steps) {
      if (step.kind === "passes") {
        for (const plugin of step.plugins) {
          const params = paramValues(plugin, overlays[step.index]!.modules);
          add(plugin.reach?.({ ...drawn, params }));
        }
      } else if (step.kind === "split") {
        const reaches = step.branches.map(reachOfSteps);
        add({
          width: Math.max(...reaches.map((reach) => reach.width)),
          height: Math.max(...reaches.map((reach) => reach.height)),
        });
      }
    }
    return { width, height };
  };
  return reachOfSteps(planSteps(graph, plugins));
}

/** Pixels of a drawing. */
const ReachStep = 64;

/**
 * A little further, so that a slider that changes how far an effect looks does
 * not change with every step how large the drawing is.
 */
export const inSteps = ({ width, height }: Size): Size => ({
  width: Math.ceil(width / ReachStep) * ReachStep,
  height: Math.ceil(height / ReachStep) * ReachStep,
});

/** The framing that shows only an area of what this one does. */
export function partOf(framing: Framing, area: Area, whole: Size): Framing {
  const width = area.width / whole.width;
  const height = area.height / whole.height;
  const x = area.left / whole.width + width / 2 - 0.5;
  const y = area.top / whole.height + height / 2 - 0.5;
  const taken = (axis: readonly [number, number]) => axis[0] * x + axis[1] * y;
  const shrunk = (axis: readonly [number, number]) =>
    [axis[0] * width, axis[1] * height] as const;
  return {
    ...framing,
    size: {
      width: framing.size.width * width,
      height: framing.size.height * height,
    },
    x: shrunk(framing.x),
    y: shrunk(framing.y),
    center: [
      framing.center[0] + taken(framing.x),
      framing.center[1] + taken(framing.y),
    ],
  };
}
