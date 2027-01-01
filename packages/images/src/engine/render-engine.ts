import type { Effect, Scope } from "effect";
import type { TgpuTextureView } from "typegpu";
import type * as d from "typegpu/data";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { DrawFailed, EffectRefused, OutOfGpuMemory } from "../errors";
import type { Drawing } from "../output/drawing";
import type { DrawWatermark } from "../output/watermark-drawing";
import type { AddedEffect } from "./added/added-effect";
import type { Graph } from "./graph/graph";
import type { DrawnLayer } from "./graph/layers";
import type { FoundPeople } from "./graph/people";
import type { Area, View } from "./part";
import type { Size } from "./passes/framing";
import type { PhotoSource, Shortfall } from "./photo-source";
import type { Picture } from "./plugin";
import type { Histogram } from "./scopes/histogram";
import type { ScopeKind, Scopes } from "./scopes/scopes";

/**
 * The rendering pipeline. A format only decides how its pixels get into the
 * first texture; from there every photo takes the same path:
 *
 *     photo -> its frame, at working size -> overlays, each through its plugins
 *           -> bitmap
 */
export interface RenderEngine {
  /** Pixels a sensor may have along its longest side. */
  readonly largestSide: number;
  /** Put a photo on the GPU, until the scope closes. */
  load: (
    source: PhotoSource,
  ) => Effect.Effect<LoadedPhoto, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  render: (
    photo: LoadedPhoto,
    graph: Graph,
    options: RenderOptions,
  ) => Effect.Effect<Frame, DrawFailed | OutOfGpuMemory>;
  /**
   * Draw a photo at the size it is exported in, to read as many bits of it as a
   * file can hold. It stays on the GPU until the scope closes.
   */
  deliver: (
    photo: LoadedPhoto,
    graph: Graph,
    options: DeliverOptions,
  ) => Effect.Effect<Delivered, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  /** The pictures that make up a photo when they lie on each other. */
  layers: (
    photo: LoadedPhoto,
    graph: Graph,
    options: DrawnWith,
  ) => readonly DrawnLayer[];
  /** Draw one of those, as large as `deliver` draws the whole. */
  deliverLayer: (
    photo: LoadedPhoto,
    graph: Graph,
    layer: DrawnLayer,
    options: DeliverOptions,
  ) => Effect.Effect<LayerDrawing, DrawFailed | OutOfGpuMemory, Scope.Scope>;
  /**
   * Draw a small picture with an effect, at both ends of its sliders. It takes
   * for ever when the effect does: the caller decides how long to wait.
   */
  tryEffect: (
    effect: AddedEffect,
  ) => Effect.Effect<void, DrawFailed | EffectRefused>;
}

export interface LoadedPhoto {
  readonly width: number;
  readonly height: number;
  /** Full size, with smaller copies so that scaling down does not alias. */
  readonly view: PhotoView;
  readonly quarterTurns: number;
  /** What the lens did to it, if the camera says. */
  readonly lens?: LensProfile | undefined;
  /** Why it is shown with less than its file holds, if it is. */
  readonly shortfall?: Shortfall | undefined;
  /** Who is in it, once that is found. Masks of people wait for it. */
  readonly people?: FoundPeople | undefined;
  /** The pictures that overlays name. One that is not here is left out. */
  readonly pictures?: ReadonlyMap<string, Picture> | undefined;
}

/** What a photo is drawn with. */
export interface DrawnWith {
  /** Ids of the plugins to draw with. Without it, all that there are. */
  readonly plugins?: readonly string[] | undefined;
  /** Effects to draw with besides those that the engine was made with. */
  readonly added?: readonly AddedEffect[] | undefined;
}

/** A photo for a file. */
export interface Delivered extends Drawing {
  /** What lies over it, by itself on nothing, for a file with layers. */
  readonly watermark: Drawing | null;
}

/** One layer: what it shows, and where. */
export interface LayerDrawing {
  readonly picture: Drawing;
  /** Its opacity is how much shows. Without one, all of the picture does. */
  readonly mask: Drawing | null;
}

/** How a photo is drawn for a file. */
export interface DeliverOptions extends DrawnWith {
  /** The most pixels that it may have along its longest side. */
  readonly longEdge: number;
  /** What to lay over it, but not over its layers. */
  readonly watermark?: DrawWatermark | undefined;
}

export interface RenderOptions extends DrawnWith {
  /** The most pixels the whole frame may have along its longest side. */
  readonly longEdge: number;
  /** The whole frame is no larger than this either. */
  readonly within?: Size | undefined;
  /** Draw only this, at its own scale, instead of the whole frame. */
  readonly view?: View | undefined;
  readonly histogram?: boolean | undefined;
  readonly scopes?: readonly ScopeKind[] | undefined;
  /** Show what an overlay covers, by its place in `overlaysOf`. */
  readonly maskOf?: number | undefined;
  /**
   * Draw effects that go by pixels as a file would show them, and scale that to
   * the size asked for. They are then drawn with up to so many pixels along the
   * longest side, and never more than the photo has. That takes far longer.
   */
  readonly finest?: number | undefined;
  /** Do without that for now. The frame says whether it is rough then. */
  readonly quick?: boolean | undefined;
  /** Nothing is drawn at this size again: do not keep textures for it. */
  readonly once?: boolean | undefined;
}

export interface Frame {
  readonly bitmap: ImageBitmap;
  /** What the bitmap shows, in a drawing of `whole` pixels. */
  readonly area: Area;
  readonly whole: Size;
  /** Whether it looks another way with `finest`, which it was drawn without. */
  readonly isRough: boolean;
  readonly histogram: Histogram | null;
  /** Without any that were asked for, nothing. */
  readonly scopes: Scopes | null;
}

export type PhotoView = TgpuTextureView<d.WgslTexture2d<d.F32>>;
