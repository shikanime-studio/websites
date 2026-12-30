import type {
  CurveControl,
  PointsControl,
  RenderPlugin,
  Rgb,
} from "@shikanime-studio/images";
import type { Graph, Layer } from "./edit-graph";
import type { AddedPoint, PlotCurve, Values } from "./plot-points";
import { measureColor, paramValues } from "@shikanime-studio/images";
import { insertAfter, isSplit, layersIn, mapSteps } from "./edit-graph";
import { levelCurve } from "./level-points";
import { Apart } from "./plot-points";
import { toneCurve } from "./tone-points";

/** Which place of a curve a color of the photo is at, and a point for it. */

/** Whose levels a curve is over: those of one channel, or of all together. */
export type Channel = "r" | "g" | "b" | "all";

const Channels: Readonly<Record<string, Channel>> = {
  ...{ Red: "r", Green: "g", Blue: "b" },
};
export const channelOf = (group: string): Channel => Channels[group] ?? "all";

/** A curve of a module, by what they are called as data. */
export interface CurveId {
  readonly module: string;
  readonly label: string;
  readonly group: string | undefined;
}

export const sameCurve = (a: CurveId, b: CurveId) =>
  a.module === b.module && a.label === b.label && a.group === b.group;

type Curve = CurveControl | PointsControl;

/** The curve of a plugin with this name. */
export const curveOf = (plugin: RenderPlugin, id: CurveId) =>
  (plugin.controls ?? []).find(
    (control): control is Curve =>
      (control.kind === "curve" || control.kind === "points") &&
      sameCurve(id, {
        ...{ module: plugin.id, label: control.label, group: control.group },
      }),
  );

/** Any curve of a plugin, to pull at. */
export const plotCurveOf = (
  plugin: RenderPlugin,
  control: Curve,
  values: Values,
): PlotCurve =>
  control.kind === "points"
    ? toneCurve(control, values, paramValues(plugin, {}))
    : levelCurve(control, values);

/** Less than this away from gray, a hue is mostly noise. */
const LeastChroma = 0.02;

/** Where a color is from left to right, or nowhere for the hue of a gray. */
export function placeOnCurve(control: Curve, color: Rgb): number | null {
  const { hue, chroma, brightness } = measureColor(color);
  if (control.kind === "points") {
    const [r, g, b] = color;
    return { r, g, b, all: brightness }[channelOf(control.group)];
  }
  if (control.axis === "hue") return chroma < LeastChroma ? null : hue;
  return control.axis === "tone" ? brightness : chroma;
}

/** The middle of some colors. */
export function meanColor(colors: readonly Rgb[]): Rgb | null {
  if (colors.length === 0) return null;
  const mean = (at: 0 | 1 | 2) =>
    colors.reduce((sum, color) => sum + color[at], 0) / colors.length;
  return [mean(0), mean(1), mean(2)];
}

/** How far from a picked place its two guards are. */
const Guard = 0.05;

/** A hue goes around a wheel, and has other colors on both sides. */
export const guardsOf = (control: Curve) =>
  control.kind === "curve" && control.axis === "hue" ? "both" : "none";

/**
 * A point at a place, or the one that is there already. Over hues it
 * gets one on each side, where there is room, that keep what is done to it from
 * the colors around.
 */
export function pickPoint(
  curveWith: (values: Values) => PlotCurve,
  values: Values,
  x: number,
  guards: ReturnType<typeof guardsOf>,
): Pick<AddedPoint, "slot" | "changes"> | null {
  const { points, add } = curveWith(values);
  const added = add(x);
  if (!added) {
    // Around the wheel of hues, the last is beside the first.
    const away = (at: number) =>
      guards === "both"
        ? Math.min(Math.abs(at - x), 1 - Math.abs(at - x))
        : Math.abs(at - x);
    const near = [...points].sort((a, b) => away(a.x) - away(b.x))[0];
    const isThere = near !== undefined && away(near.x) <= Apart;
    return isThere ? { slot: near.slot, changes: {} } : null;
  }
  const sides = guards === "both" ? [x - Guard, x + Guard] : [];
  const changes = sides.reduce(
    (now, side) => ({
      ...now,
      ...curveWith({ ...values, ...now }).add(side)?.changes,
    }),
    added.changes,
  );
  return { slot: added.slot, changes };
}

const EndId = "picked-from";

/** A graph, and the place in it of a step whose input is asked for. */
interface Asked {
  readonly graph: Graph;
  readonly place: number;
}

/** What a new step after this one is given. */
export function graphAfter(graph: Graph, id: string): Asked {
  const end: Layer = {
    ...{ id: EndId, name: "", visible: true, opacity: 1 },
    ...{ mask: { kind: "all" }, modules: {} },
  };
  const ended = insertAfter(graph, [end], id);
  const place = layersIn(ended).findIndex((layer) => layer.id === EndId);
  return { graph: ended, place };
}

/**
 * What a module of this step is given: the step does what comes before the
 * module, and is for the whole photo.
 */
export function graphBefore(
  graph: Graph,
  id: string,
  isEarlier: (module: string) => boolean,
): Asked {
  const cut = mapSteps(graph, (step) => {
    if (step.id !== id || isSplit(step)) return step;
    const { range: _, ...rest } = step;
    const modules = Object.fromEntries(
      Object.entries(step.modules).filter(([module]) => isEarlier(module)),
    );
    return { ...rest, mask: { kind: "all" }, opacity: 1, modules };
  });
  return graphAfter(cut, id);
}
