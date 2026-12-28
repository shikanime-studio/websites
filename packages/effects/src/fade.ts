import type { d } from "typegpu";

/**
 * What an effect gets when it says `import … from "fade"`. This is all there is
 * to know to write one. What is behind it can change; this stays.
 */

/** Types and functions of shaders, from TypeGPU. */
export { d, std } from "typegpu";

/** One slider. At its default the effect must leave the photo as it is. */
export interface Slider {
  readonly label: string;
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Sliders of one group are shown together, one group at a time. */
  readonly group?: string;
}

/** What a pixel can be made from. */
export interface Tools<Params> {
  /** Where the sliders are. */
  readonly params: { readonly [Name in keyof Params]: number };
  readonly drawing: {
    /** Of the photo within its crop, as it is drawn now, in pixels. */
    readonly size: d.v2f;
    /**
     * A thousandth of the longest side of the photo, in pixels. What is
     * measured in it looks the same on a screen and in an export.
     */
    readonly unit: number;
  };
  /** The color at a place, in pixels. Past an edge it is that of the edge. */
  readonly read: (at: d.v2f) => d.v3f;
  /** How bright a color is, from 0 to 1. */
  readonly brightness: (color: d.v3f) => number;
}

export interface EffectSource<Params> {
  /** Names the effect in saved edits: letters and digits, and only yours. */
  readonly id: string;
  readonly label: string;
  /** The name of a Lucide icon, such as "grip". */
  readonly icon?: string;
  /** What to know about it that its sliders do not say. */
  readonly hint?: string;
  /** Which tools it is among. */
  readonly workspace?: "color" | "effects";
  /** When it is drawn, from first to last. */
  readonly stage?: "tone" | "color" | "detail" | "effect" | "finish";
  readonly params: Params;
  /**
   * How far from its own place a pixel reads, in the unit of the drawing: a
   * number, or the name of the slider that says it. Without it, Fade has to
   * draw all of the photo even when only a part is on screen.
   */
  readonly reach?: number | (keyof Params & string);
  /**
   * Gives the function that is run for every pixel. That one must start with
   * "use gpu": it becomes a shader.
   */
  readonly pixel: (tools: Tools<Params>) => (at: d.v2f) => d.v3f;
}

export const defineEffect = <
  const Params extends Readonly<Record<string, Slider>>,
>(
  effect: EffectSource<Params>,
): EffectSource<Params> => effect;
