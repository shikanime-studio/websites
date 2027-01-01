import type {
  StorageFlag,
  TgpuRoot,
  TgpuTexture,
  TgpuTextureView,
} from "typegpu";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { Body, Face } from "./graph/people";
import type { ModuleSettings } from "./module-settings";
import type { Framing, Size } from "./passes/framing";
import type { LensModel } from "./passes/lens";
import type { Move } from "./passes/reshape";
import type { Ground, Track } from "./tracks";
import { Record } from "effect";
import { d } from "typegpu";

/**
 * What a rendering module is. The engine knows nothing about light or color:
 * it loads plugins, and an overlay says which of them it uses, and how.
 *
 * Shader code is TypeScript marked `'use gpu'` (TypeGPU). The same function
 * runs in a plain unit test.
 */

/** One slider. The default must leave the image as it is. */
export interface ParamSpec {
  readonly label: string;
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Parameters of one group are shown together, one group at a time. */
  readonly group?: string;
  /** `folded` ones are for few photos, and shown once they are asked for. */
  readonly place?: "folded";
  /**
   * The colors that it leads to, from its lowest value to its highest, for the
   * slider to show. It is given how all parameters are set.
   */
  readonly track?: (values: Readonly<Record<string, number>>) => Track;
}

export type Params = Readonly<Record<string, ParamSpec>>;

export type ParamValues<P extends Params = Params> = {
  readonly [K in keyof P]: number;
};

/**
 * Where a pixel is in the photo and in what is left of it by a crop, both from
 * the top left. `size` is that of the whole photo as it is drawn, in pixels.
 */
export const PointSchema = d.struct({
  uv: d.vec2f,
  inFrame: d.vec2f,
  size: d.vec2f,
});
export type Point = d.Infer<typeof PointSchema>;

/**
 * When a module runs, from first to last. The frame, the lens and what changes
 * colors are always before what needs the whole image.
 */
export const Stages = [
  "frame",
  "lens",
  "shape",
  "patch",
  "tone",
  "color",
  "detail",
  "effect",
  "finish",
] as const;
export type Stage = (typeof Stages)[number];

/** Which tools a module is among: those for color, or those for effects. */
export type PluginWorkspace = "color" | "effects";

/**
 * Something to drag that sets several parameters at once, as data, so that any
 * plugin can have one. The parameters keep sliders of their own. With a `group`
 * it is for the parameters of that group.
 */
export type Control =
  | {
      /** A hue by its direction, and how much of it by the distance. */
      readonly kind: "wheel";
      readonly label: string;
      readonly group?: string;
      readonly hue: string;
      readonly amount: string;
      /** Shown under the wheel. */
      readonly level?: string;
      /**
       * Of which tone it is about, from 0 to 1, for one that can be moved. Below
       * 0 it is not there. It has no slider: see `slidersOf`.
       */
      readonly place?: string;
    }
  | {
      /** A picture to draw with, which the overlay then names. */
      readonly kind: "picture";
      readonly label: string;
      /** Its parameters do nothing without a picture. */
      readonly group: string;
      /** Of how much it shows. */
      readonly amount: string;
      /** Put back for a new picture, which then looks as it is. */
      readonly cleared?: readonly string[];
    }
  | {
      /**
       * A picture that is made for a part of this photo, which the overlay then
       * names. Its parameters have no sliders: see `slidersOf`.
       */
      readonly kind: "made";
      readonly label: string;
      readonly group: string;
      /** Of whether it is there. */
      readonly amount: string;
      /** Of where it lies. */
      readonly area: readonly string[];
    }
  | CurveControl
  | PointsControl;

/**
 * Points of a curve with a slider each, and where they usually are from left to
 * right, 0 to 1. `place` is where someone moved it to. It has no slider, and
 * below 0 the point is not there.
 */
export type SlidPoints = ReadonlyArray<{
  readonly param: string;
  readonly at: number;
  readonly place: string;
}>;

/**
 * Points that go anywhere: where each is from left to right, and up. One whose
 * `x` is below 0 is not there. These parameters have no sliders: see
 * `slidersOf`.
 */
export type FreePoints = ReadonlyArray<{
  readonly x: string;
  readonly y: string;
}>;

/** A curve that bends away from a level line, up to 1 and down to -1. */
export interface CurveControl {
  readonly kind: "curve";
  readonly label: string;
  readonly group?: string;
  /** What goes from left to right. Hues begin again where they end. */
  readonly axis: "tone" | "saturation" | "hue";
  /** What to show behind it. */
  readonly ground?: Ground;
  /** Those with a slider. They keep what is done to one place near it. */
  readonly points: SlidPoints;
  readonly added: FreePoints;
}

/** A curve over the tones that starts as a diagonal, all of whose points move. */
export interface PointsControl {
  readonly kind: "points";
  readonly label: string;
  readonly group: string;
  /** One that is there by default always is. */
  readonly points: FreePoints;
  /** What to show behind it. */
  readonly ground?: Ground;
  /** What sliders do to the same tones, which is added to it. */
  readonly over: { readonly points: SlidPoints };
  /** Of how much it does, from nothing at 0 to all that is drawn at 1. */
  readonly strength: string;
}

const placesOf = (points: FreePoints) => points.flatMap(({ x, y }) => [x, y]);
const movedBy = (points: SlidPoints) => points.map(({ place }) => place);

/** The parameters that a control sets. */
export function paramsOf(control: Control): readonly string[] {
  switch (control.kind) {
    case "curve":
      return [
        ...control.points.flatMap(({ param, place }) => [param, place]),
        ...placesOf(control.added),
      ];
    case "points":
      return placesOf(control.points);
    case "picture":
      return [control.amount, ...(control.cleared ?? [])];
    case "made":
      return [control.amount, ...control.area];
    case "wheel":
      return [
        ...[control.hue, control.amount],
        ...(control.level ? [control.level] : []),
        ...(control.place ? [control.place] : []),
      ];
  }
}

/** The parameters of a control that have no slider. */
function placedBy(control: Control): readonly string[] {
  switch (control.kind) {
    case "points":
      return [...placesOf(control.points), ...movedBy(control.over.points)];
    case "curve":
      return [...placesOf(control.added), ...movedBy(control.points)];
    case "made":
      return paramsOf(control);
    case "wheel":
      return control.place ? [control.place] : [];
    case "picture":
      return [];
  }
}

/** The parameters that have a slider: all but the places of points and pictures. */
export function slidersOf({
  params,
  controls = [],
}: PluginBase<Params>): ReadonlyArray<readonly [string, ParamSpec]> {
  const placed = new Set(controls.flatMap(placedBy));
  return Object.entries(params).filter(([param]) => !placed.has(param));
}

/** What a module draws a picture with, if it can. */
export const pictureControlOf = ({ controls = [] }: PluginBase<Params>) =>
  controls.find((control) => control.kind === "picture");

/** What a module covers a part of the photo with, if it does. */
export const madeControlOf = ({ controls = [] }: PluginBase<Params>) =>
  controls.find((control) => control.kind === "made");

interface PluginBase<P extends Params> {
  /** Names the module in saved edits and in the shader: letters and digits. */
  readonly id: string;
  readonly label: string;
  /**
   * The name of a Lucide icon, such as "sun". What shows the module decides
   * which names it knows, and has one icon for all others.
   */
  readonly icon?: string;
  /** What to know about it that its sliders do not say. */
  readonly hint?: string;
  /** Among the effects unless it says. */
  readonly workspace?: PluginWorkspace;
  readonly controls?: readonly Control[];
  /**
   * Whether each control, and each parameter without one, changes a photo by
   * itself, so that each can be an edit of its own. Otherwise they are one.
   */
  readonly apart?: true;
  /** That of its kind unless it says: see `stageOf`. */
  readonly stage?: Stage;
  readonly params: P;
}

/**
 * Changes a pixel from its own color. The engine fuses every color plugin into
 * one pass, so adding one costs no texture. Colors are sRGB encoded and may go
 * above 1; the engine clamps them when it draws the result.
 */
export interface ColorPlugin<
  P extends Params = Params,
  V = ParamValues<P>,
> extends PluginBase<P> {
  readonly kind: "color";
  /**
   * What to work out once for all pixels. The shader is then given this in
   * place of the parameters.
   */
  readonly prepared?: {
    readonly schema: d.WgslStruct;
    readonly from: (params: ParamValues<P>) => V;
  };
  readonly apply: (color: d.v3f, params: V, at: Point) => d.v3f;
}

/** The texture every pass reads and writes. */
export type WorkingTexture = TgpuTexture<{
  size: readonly [number, number];
  format: typeof WorkingFormat;
}> &
  StorageFlag & {
    readonly usableAsSampled: true;
    readonly usableAsRender: true;
  };

export const WorkingFormat = "rgba16float";

/** A picture on the GPU, with smaller copies of itself. */
export interface Picture extends Size {
  readonly view: TgpuTextureView<d.WgslTexture2d<d.F32>>;
}

export interface PassInput<P extends Params> {
  readonly input: WorkingTexture;
  readonly output: WorkingTexture;
  readonly width: number;
  readonly height: number;
  /** The size of the whole photo at this scale, also when it is cropped. */
  readonly photo: Size;
  /** The size of the whole frame at this scale, also when a part is drawn. */
  readonly frame: Size;
  /** Where in the frame the drawing starts. */
  readonly origin: { readonly x: number; readonly y: number };
  /** Pixels drawn for each pixel of the photo, along a side. */
  readonly scale: number;
  readonly params: ParamValues<P>;
  /**
   * How much of the drawing is let through where, from 0 to 1 in the first
   * channel, whatever the opacity. That is done afterwards for every plugin, so
   * only one that has to know what is around the mask needs it. It is drawn
   * when it is asked for, which only a plugin that `looksAtMask` may do.
   */
  readonly mask: () => WorkingTexture;
  /**
   * The same for everyone in the photo, whatever the mask of the overlay, for a
   * plugin that `looksAtPeople`. It is empty until they are found.
   */
  readonly people: () => WorkingTexture;
  /** The one that the overlay names, if it does and it is there. */
  readonly picture: Picture | null;
  /** Of the `pictures` that the plugin itself names, one that is there. */
  readonly pictureOf: (id: string) => Picture | null;
}

/** Sees the whole image, and records whatever GPU work it needs. */
export interface PassPlugin<P extends Params = Params> extends PluginBase<P> {
  readonly kind: "pass";
  /**
   * How far from a pixel, in pixels of the drawing, its color may depend on
   * others. When a part of the photo is drawn, that much around it is too.
   * Without this, all of the photo is.
   */
  readonly reach?: (
    drawn: Pick<PassInput<P>, "params" | "photo" | "scale">,
  ) => Size;
  /**
   * Whether it asks for the mask. What it draws is otherwise kept while the mask
   * is moved. It may go by nothing else than what `PassInput` gives it.
   */
  readonly looksAtMask?: true;
  /**
   * Whether what it draws of a smaller photo is what it draws of the photo, made
   * smaller. Without this, what is on screen is drawn as large as the photo is.
   */
  readonly looksAlike?: true;
  /** Whether it asks for the people. Someone then has to find them. */
  readonly looksAtPeople?: true;
  /** Ids of the pictures that it always draws with. Who draws has them. */
  readonly pictures?: readonly string[];
  /** Called once per device, the first time the effect is used. */
  readonly create: (root: TgpuRoot) => (pass: PassInput<P>) => void;
}

/** Decides which part of the photo is shown. Its mask and opacity do nothing. */
export interface FramePlugin<P extends Params = Params> extends PluginBase<P> {
  readonly kind: "frame";
  readonly frame: (photo: Size, params: ParamValues<P>) => Framing;
}

/**
 * Says what the lens did to the photo, for the engine to undo. Its mask and
 * opacity do nothing. By default it goes by what the camera knows, if anything.
 */
export interface LensPlugin<P extends Params = Params> extends PluginBase<P> {
  readonly kind: "lens";
  readonly lens: (
    known: LensProfile | undefined,
    params: ParamValues<P>,
  ) => LensModel;
}

interface ShapeBase<
  P extends Params,
  Of extends string,
  Shaped,
> extends PluginBase<P> {
  readonly kind: "shape";
  readonly of: Of;
  /**
   * What to do to one of them, one move after the other. They are where the moves
   * before these have put them. `aspect` is the width of the photo for its height.
   */
  readonly shape: (
    one: Shaped,
    params: ParamValues<P>,
    aspect: number,
  ) => readonly Move[];
}

/**
 * Bends the photo around the faces or the bodies in it, once they are found. If
 * the mask of its overlay is for one person, only theirs is. Masks do nothing
 * else to it, and with less opacity it does as much less.
 */
export type ShapePlugin<P extends Params = Params> =
  | ShapeBase<P, "faces", Face>
  | ShapeBase<P, "bodies", Body>;

/** Where a picture lies on the photo as it was taken, in fractions of it. */
export interface PatchArea extends Size {
  readonly left: number;
  readonly top: number;
}

/**
 * Covers a part of the photo with the picture that its overlay names, through
 * the mask and the opacity of that. It is done to the photo itself, as spots are
 * healed, so all steps change what covers it as they do the rest.
 */
export interface PatchPlugin<P extends Params = Params> extends PluginBase<P> {
  readonly kind: "patch";
  /** Nothing is covered without one. */
  readonly area: (params: ParamValues<P>) => PatchArea | null;
}

export type RenderPlugin =
  | ColorPlugin
  | PassPlugin
  | FramePlugin
  | LensPlugin
  | ShapePlugin
  | PatchPlugin;

const StageOfKind: Readonly<Record<RenderPlugin["kind"], Stage>> = {
  frame: "frame",
  lens: "lens",
  shape: "shape",
  patch: "patch",
  color: "color",
  pass: "effect",
};

export const stageOf = ({
  kind,
  stage = StageOfKind[kind],
}: Pick<RenderPlugin, "kind" | "stage">): Stage => stage;

/** Negative when the first runs before the second, by their stages. */
export const compareStages = (
  a: Pick<RenderPlugin, "kind" | "stage">,
  b: Pick<RenderPlugin, "kind" | "stage">,
): number => Stages.indexOf(stageOf(a)) - Stages.indexOf(stageOf(b));

/*
 * Each of these knows the names of its parameters where it is defined, and any
 * plugin at all once it is among others: `paramValues` gives it those names.
 */

export function defineColorPlugin<const P extends Params, V = ParamValues<P>>(
  plugin: Omit<ColorPlugin<P, V>, "kind">,
): ColorPlugin;
export function defineColorPlugin(
  plugin: Omit<ColorPlugin, "kind">,
): ColorPlugin {
  return { ...plugin, kind: "color" };
}

export function definePassPlugin<const P extends Params>(
  plugin: Omit<PassPlugin<P>, "kind">,
): PassPlugin;
export function definePassPlugin(plugin: Omit<PassPlugin, "kind">): PassPlugin {
  return { ...plugin, kind: "pass" };
}

export function defineFramePlugin<const P extends Params>(
  plugin: Omit<FramePlugin<P>, "kind">,
): FramePlugin;
export function defineFramePlugin(
  plugin: Omit<FramePlugin, "kind">,
): FramePlugin {
  return { ...plugin, kind: "frame" };
}

export function defineLensPlugin<const P extends Params>(
  plugin: Omit<LensPlugin<P>, "kind">,
): LensPlugin;
export function defineLensPlugin(plugin: Omit<LensPlugin, "kind">): LensPlugin {
  return { ...plugin, kind: "lens" };
}

export function defineFacePlugin<const P extends Params>(
  plugin: Omit<ShapeBase<P, "faces", Face>, "kind" | "of">,
): ShapePlugin;
export function defineFacePlugin(
  plugin: Omit<ShapeBase<Params, "faces", Face>, "kind" | "of">,
): ShapePlugin {
  return { ...plugin, kind: "shape", of: "faces" };
}

export function defineBodyPlugin<const P extends Params>(
  plugin: Omit<ShapeBase<P, "bodies", Body>, "kind" | "of">,
): ShapePlugin;
export function defineBodyPlugin(
  plugin: Omit<ShapeBase<Params, "bodies", Body>, "kind" | "of">,
): ShapePlugin {
  return { ...plugin, kind: "shape", of: "bodies" };
}

export function definePatchPlugin<const P extends Params>(
  plugin: Omit<PatchPlugin<P>, "kind">,
): PatchPlugin;
export function definePatchPlugin(
  plugin: Omit<PatchPlugin, "kind">,
): PatchPlugin {
  return { ...plugin, kind: "patch" };
}

/** Parameters made in a loop, which keep the names that the loop gives. */
export function paramTable<Name extends string>(
  entries: ReadonlyArray<readonly [Name, ParamSpec]>,
): Record<Name, ParamSpec>;
export function paramTable(
  entries: ReadonlyArray<readonly [string, ParamSpec]>,
): Record<string, ParamSpec> {
  return Object.fromEntries(entries);
}

/** Parameters by name, with defaults for those not set. */
export const valuesOf = <Name extends string>(
  params: Readonly<Record<Name, ParamSpec>>,
  set: ModuleSettings[string] = {},
): Record<Name, number> =>
  Record.map(params, (spec, name) => set[name] ?? spec.default);

export const paramValues = (
  { id, params }: RenderPlugin,
  settings: ModuleSettings,
): Record<string, number> => valuesOf(params, settings[id]);

/** What the shader of a color plugin is given. */
export const shaderValues = (
  plugin: ColorPlugin,
  settings: ModuleSettings,
): Record<string, number> => {
  const values = paramValues(plugin, settings);
  return plugin.prepared?.from(values) ?? values;
};

export function isActive(
  plugin: RenderPlugin,
  settings: ModuleSettings,
): boolean {
  const values = paramValues(plugin, settings);
  return Object.entries(plugin.params).some(
    ([key, spec]) => values[key] !== spec.default,
  );
}

/** What a module or a parameter can be called, since shaders name them too. */
export const ParamName = /^[a-z][a-z0-9]*$/i;

function checkSlid(id: string, points: SlidPoints): void {
  const isRising = points.every(
    ({ at }, i) => at >= 0 && at <= 1 && (i === 0 || at > points[i - 1]!.at),
  );
  if (points.length < 2 || !isRising) {
    throw new Error(`${id} has a curve whose points are not in place`);
  }
}

/** Reject what would only fail later, inside a generated shader. */
export function checkPlugins(plugins: readonly RenderPlugin[]): void {
  const ids = new Set<string>();
  for (const { id, params, controls = [] } of plugins) {
    if (ids.has(id)) throw new Error(`Two plugins are named ${id}`);
    ids.add(id);
    const names = Object.keys(params);
    if (names.length === 0) throw new Error(`${id} has no parameters`);
    for (const name of [id, ...names]) {
      if (!ParamName.test(name)) throw new Error(`${name} is not a valid name`);
    }
    for (const control of controls) {
      const own =
        control.kind === "points"
          ? [
              ...control.over.points.flatMap(({ param, place }) => [
                param,
                place,
              ]),
              control.strength,
            ]
          : [];
      const unknown = [...paramsOf(control), ...own].find(
        (name) => !names.includes(name),
      );
      if (unknown !== undefined) {
        throw new Error(`${id} has a control for ${unknown}, which it has not`);
      }
      if (control.kind === "curve") checkSlid(id, control.points);
      if (control.kind === "points") checkSlid(id, control.over.points);
    }
  }
}
