import type { StorageFlag, TgpuRoot, TgpuTexture } from "typegpu";
import type { LensProfile } from "../codec/raf-lens";
import type { Framing, Size } from "./framing";
import type { LensModel } from "./lens";
import { Schema } from "effect";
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
  readonly params: P;
}

/**
 * Changes a pixel from its own color. The engine fuses every color plugin into
 * one pass, so adding one costs no texture. Colors are sRGB encoded and may go
 * above 1; the engine clamps them when it draws the result.
 */
export interface ColorPlugin<P extends Params = Params>
  extends PluginBase<P> {
  readonly kind: "color";
  readonly apply: (
    color: d.v3f,
    params: ParamValues<P>,
    at: Point,
  ) => d.v3f;
}

/** The texture every pass reads and writes. */
export type WorkingTexture = TgpuTexture<{
  size: readonly [number, number];
  format: typeof WorkingFormat;
}> &
StorageFlag & { readonly usableAsSampled: true; readonly usableAsRender: true };

export const WorkingFormat = "rgba16float";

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
}

/** Sees the whole image, and records whatever GPU work it needs. */
export interface PassPlugin<P extends Params = Params>
  extends PluginBase<P> {
  readonly kind: "pass";
  /**
   * How far from a pixel, in pixels of the drawing, its color may depend on
   * others. When a part of the photo is drawn, that much around it is too.
   * Without this, all of the photo is.
   */
  readonly reach?: (
    drawn: Pick<PassInput<P>, "params" | "photo" | "scale">,
  ) => Size;
  /** Called once per device, the first time the effect is used. */
  readonly create: (root: TgpuRoot) => (pass: PassInput<P>) => void;
}

/** Decides which part of the photo is shown. Its mask and opacity do nothing. */
export interface FramePlugin<P extends Params = Params>
  extends PluginBase<P> {
  readonly kind: "frame";
  readonly frame: (photo: Size, params: ParamValues<P>) => Framing;
}

/**
 * Says what the lens did to the photo, for the engine to undo. Its mask and
 * opacity do nothing. By default it goes by what the camera knows, if anything.
 */
export interface LensPlugin<P extends Params = Params>
  extends PluginBase<P> {
  readonly kind: "lens";
  readonly lens: (
    known: LensProfile | undefined,
    params: ParamValues<P>,
  ) => LensModel;
}

export type RenderPlugin = ColorPlugin | PassPlugin | FramePlugin | LensPlugin;

/** Keep the parameter names in the types of `apply`. */
export const defineColorPlugin = <const P extends Params>(
  plugin: Omit<ColorPlugin<P>, "kind">,
): ColorPlugin =>
  ({ ...plugin, kind: "color" }) as unknown as ColorPlugin;

export const definePassPlugin = <const P extends Params>(
  plugin: Omit<PassPlugin<P>, "kind">,
): PassPlugin =>
  ({ ...plugin, kind: "pass" }) as unknown as PassPlugin;

export const defineFramePlugin = <const P extends Params>(
  plugin: Omit<FramePlugin<P>, "kind">,
): FramePlugin =>
  ({ ...plugin, kind: "frame" }) as unknown as FramePlugin;

export const defineLensPlugin = <const P extends Params>(
  plugin: Omit<LensPlugin<P>, "kind">,
): LensPlugin =>
  ({ ...plugin, kind: "lens" }) as unknown as LensPlugin;

/** What an overlay asks of the plugins, by plugin id then parameter name. */
export const ModuleSettingsSchema = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.Finite),
);
export type ModuleSettings = typeof ModuleSettingsSchema.Type;

/** A plugin's parameters, with defaults for those not set. */
export function paramValues(
  plugin: RenderPlugin,
  settings: ModuleSettings,
): Record<string, number> {
  const set = settings[plugin.id];
  return Object.fromEntries(
    Object.entries(plugin.params).map(([key, spec]) => [
      key,
      set?.[key] ?? spec.default,
    ]),
  );
}

export function isActive(
  plugin: RenderPlugin,
  settings: ModuleSettings,
): boolean {
  const values = paramValues(plugin, settings);
  return Object.entries(plugin.params).some(
    ([key, spec]) => values[key] !== spec.default,
  );
}

const Identifier = /^[a-z][a-z0-9]*$/i;

/** Reject what would only fail later, inside a generated shader. */
export function checkPlugins(plugins: readonly RenderPlugin[]): void {
  const ids = new Set<string>();
  for (const { id, params } of plugins) {
    if (ids.has(id)) throw new Error(`Two plugins are named ${id}`);
    ids.add(id);
    const names = Object.keys(params);
    if (names.length === 0) throw new Error(`${id} has no parameters`);
    for (const name of [id, ...names]) {
      if (!Identifier.test(name)) throw new Error(`${name} is not a valid name`);
    }
  }
}
