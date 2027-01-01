import type { Slider } from "./slider";

/**
 * How the tools of Fade are set, by the id of the tool and then of its slider,
 * such as `{ light: { exposure: 0.5 } }`.
 */
export type Settings = Readonly<
  Record<string, Readonly<Record<string, number>>>
>;

/** What an action may know of a photo. It never sees the photo itself. */
export interface ChosenPhoto {
  /** Of every tool that is on, also where nobody moved a slider. */
  readonly settings: Settings;
}

/** What an action works with. */
export interface Tools<Name extends string> {
  /** Those that the person chose, in the order in which they are shown. */
  readonly photos: readonly ChosenPhoto[];
  /** Where the sliders of the action are. */
  readonly sliders: { readonly [Key in Name]: number };
}

/** An action that changes the edits of the photos that a person chooses. */
export interface EditAction<Name extends string = never> {
  /** Names the action: letters and digits, and only yours. */
  readonly id: string;
  readonly label: string;
  /** The name of a Lucide icon, such as "blend". */
  readonly icon?: string;
  /** What to know about it that its name does not say. */
  readonly hint?: string;
  /** How to go about it, for its page in the guide: a paragraph a line. */
  readonly guide?: string;
  /** What to ask before it starts. */
  readonly sliders?: { readonly [Key in Name]: Slider };
  /** How many photos it needs. One when left out. */
  readonly fewest?: number;
  /**
   * Gives what to set on each photo, in the order of the photos. What is left
   * out stays as it is, and a photo with `undefined` is not changed.
   */
  readonly run: (
    tools: Tools<NoInfer<Name>>,
  ) => ReadonlyArray<Settings | undefined>;
}

export const make = <const Name extends string = never>(
  action: EditAction<Name>,
): EditAction<Name> => action;
