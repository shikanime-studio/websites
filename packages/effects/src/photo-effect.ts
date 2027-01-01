import type { d } from "typegpu";
import type { Picture } from "./picture";
import type { Slider, Track } from "./slider";

/** What a pixel can be made from. */
export interface Tools<
  Name extends string,
  Pass extends string = never,
  Pictures extends string = never,
> {
  readonly sliders: { readonly [Key in Name]: number };
  readonly drawing: {
    /** Of the photo within its crop, as it is drawn now, in pixels. */
    readonly size: d.v2f;
    /**
     * A thousandth of the longest side of the photo, in pixels. What is
     * measured in it looks the same on a screen and in an export.
     */
    readonly unit: number;
    /** How many times the pass was drawn before, for one with `times`. */
    readonly round: number;
    /**
     * How many pixels of the drawing one of the photo takes, along a side. What
     * is measured in it belongs to the pixels of the photo, like its noise.
     */
    readonly scale: number;
  };
  /** The color at a place, in pixels. Past an edge it is that of the edge. */
  readonly read: (at: d.v2f) => d.v3f;
  /** What each pass drew at a place, in pixels, by the name of the pass. */
  readonly passes: { readonly [Key in Pass]: (at: d.v2f) => d.v4f };
  /**
   * What each picture has at a place in the photo, in pixels, by its name. The
   * picture is as large as it has to be to cover the photo, with its middle on
   * that of the photo. It is turned to stand or lie as the photo does, and
   * goes on in a mirror past its edge. The last of the four numbers is 0 where
   * it is clear, and 1 where it is not.
   */
  readonly pictures: { readonly [Key in Pictures]: (at: d.v2f) => d.v4f };
  /** How bright a color is, from 0 to 1. */
  readonly brightness: (color: d.v3f) => number;
}

/**
 * How far from its own place a pixel reads, in the unit of the drawing: a
 * number, or the name of the slider that says it. What reads the same number of
 * pixels at any size says how many: `{ pixels: 5 }`.
 */
export type Reach<Name extends string> =
  | number
  | Name
  | { readonly pixels: number };

/**
 * A drawing that is made before the effect itself, for it to read. It sees the
 * photo, and what the passes before it drew.
 */
export interface Pass<
  Name extends string,
  Others extends string,
  Pictures extends string = never,
> {
  /** How far from its own place it reads, like that of the effect. */
  readonly reach?: Reach<Name>;
  /**
   * How many times it is drawn. Each time it can read what it drew the time
   * before, by its own name. The first time, that is the photo.
   */
  readonly times?: number;
  /**
   * Like that of the effect, but it gives four numbers of any kind for each
   * pixel, and nobody sees them. They are kept as halves: about three digits.
   */
  readonly pixel: (
    tools: Tools<Name, Others, Pictures>,
  ) => (at: d.v2f) => d.v4f;
}

/** A hue by its direction, and how much of it by the distance. */
export interface Wheel<Name extends string> {
  readonly kind: "wheel";
  readonly label: string;
  /** It is for the sliders of this group. */
  readonly group?: string;
  /** The sliders that it sets. */
  readonly hue: Name;
  readonly amount: Name;
  /** Shown under the wheel. */
  readonly level?: Name;
  /**
   * Of which tone it is about, from black at 0 to white at 1, for one that
   * people can move. Below 0 it is not there, so that they can add it.
   */
  readonly place?: Name;
}

/**
 * A line that a person bends, for the shader to ask how high it is at a place
 * from 0 to 1: from -1 to 1, and 0 all along by default. Besides its own points
 * there is room for others, which are placed on it.
 */
export interface Curve<Name extends string> {
  readonly label: string;
  /** It is for the sliders of this group. */
  readonly group: string;
  /** What goes from left to right. Hues begin again where they end. */
  readonly axis: "tone" | "saturation" | "hue";
  /** Its own points, from left to right, each with the slider that holds it. */
  readonly points: ReadonlyArray<{
    readonly slider: Name;
    readonly at: number;
  }>;
  /** The colors that it leads to, as rows from the lowest to the highest. */
  readonly ground?: readonly Track[];
}

/** What any effect says of itself. */
interface Said<Name extends string> {
  /** Names the effect in saved edits: letters and digits, and only yours. */
  readonly id: string;
  readonly label: string;
  /** The name of a Lucide icon, such as "grip". */
  readonly icon?: string;
  /** What to know about it that its sliders do not say. */
  readonly hint?: string;
  /** How to go about it, for its page in the guide: a paragraph a line. */
  readonly guide?: string;
  /** Which tools it is among. */
  readonly workspace?: "color" | "effects";
  /** When it is drawn, from first to last. */
  readonly stage?: "tone" | "color" | "detail" | "effect" | "finish";
  readonly sliders: { readonly [Key in Name]: Slider };
  /** What sets several sliders at once. They are still there. */
  readonly controls?: ReadonlyArray<Wheel<NoInfer<Name>>>;
  /** With it, each slider and control can be an edit of its own. */
  readonly apart?: true;
}

/** An effect that changes the colors of a photo. */
export interface PhotoEffect<
  Name extends string,
  Others extends string = never,
  Pictures extends string = never,
> extends Said<Name> {
  /** Without it, Fade draws all of the photo even if only a part is seen. */
  readonly reach?: Reach<NoInfer<Name>>;
  /**
   * What to draw first, in this order: up to 8 passes, by name. With all the
   * times that they are drawn, an effect draws up to 64 times.
   */
  readonly passes?: {
    readonly [Key in Others]: Pass<
      NoInfer<Name>,
      NoInfer<Others>,
      NoInfer<Pictures>
    >;
  };
  /** The pictures that it draws with, up to 4, by name. */
  readonly pictures?: { readonly [Key in Pictures]: Picture };
  /**
   * Gives the function that is run for every pixel. That one must start with
   * "use gpu": it becomes a shader.
   */
  readonly pixel: (
    tools: Tools<NoInfer<Name>, NoInfer<Others>, NoInfer<Pictures>>,
  ) => (at: d.v2f) => d.v3f;
}

/** What a color can be made from. */
export interface ColorTools<
  Name extends string,
  Curves extends string = never,
> extends Pick<Tools<Name>, "sliders" | "brightness"> {
  /** How high each curve is at a place from 0 to 1, by its name. */
  readonly curves: { readonly [Key in Curves]: (at: number) => number };
}

/**
 * An effect that makes each color from that color alone, and where it is. Many
 * of them cost little more than one, as they can be drawn in one go.
 */
export interface ColorEffect<
  Name extends string,
  Curves extends string = never,
> extends Said<Name> {
  /** Up to 4, by name. */
  readonly curves?: { readonly [Key in Curves]: Curve<NoInfer<Name>> };
  /**
   * Gives the function that makes a color from the one before, and its place
   * in the crop from 0 to 1. It must start with "use gpu" too.
   */
  readonly color: (
    tools: ColorTools<NoInfer<Name>, NoInfer<Curves>>,
  ) => (color: d.v3f, place: d.v2f) => d.v3f;
}

export const makeColor = <
  const Name extends string,
  const Curves extends string = never,
>(
  effect: ColorEffect<Name, Curves>,
): ColorEffect<Name, Curves> => effect;

export const make = <
  const Name extends string,
  const Others extends string = never,
  const Pictures extends string = never,
>(
  effect: PhotoEffect<Name, Others, Pictures>,
): PhotoEffect<Name, Others, Pictures> => effect;
