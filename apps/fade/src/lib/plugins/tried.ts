import type {
  ListedEffect,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { AddedEffect, Graph, Params } from "@shikanime-studio/images";
import { slidersAsParams } from "@shikanime-studio/images";
import { Record } from "effect";
import { globalLayer } from "../edits/edits";

/** A module on a photo to look at, with nothing else, and nothing saved. */

/** Where its sliders are, by their names. */
export type Values = Readonly<Record<string, number>>;

type Sliders = Params;

/** What there is to draw. */
export type Tried =
  /** One of the marketplace, which still has to be made. */
  | Pick<ListedEffect, "_tag" | "id" | "shown" | "source">
  | Pick<ListedPreset, "_tag" | "id" | "modules">
  /** An effect that someone added. */
  | {
      readonly _tag: "own";
      readonly id: string;
      readonly effect: AddedEffect;
      readonly shown?: Values;
    }
  /** One that Fade comes with. Only the sliders that it is shown with move. */
  | {
      readonly _tag: "tool";
      readonly id: string;
      readonly sliders: Sliders;
      readonly shown: Values;
    };

/** How much of a preset there is. It has no sliders of its own. */
export const PresetSliders = {
  strength: { label: "Strength", default: 1, min: 0, max: 1, step: 0.01 },
} as const satisfies Sliders;

/** What there is to move, or nothing while an effect is still being made. */
export function slidersOf(tried: Tried, effect: AddedEffect | null): Sliders {
  switch (tried._tag) {
    case "preset":
      return PresetSliders;
    case "tool":
      return Record.filter(tried.sliders, (_, name) => name in tried.shown);
    case "effect":
    case "own":
      return effect ? slidersAsParams(effect.declaration.sliders) : {};
  }
}

/** Where its sliders are at first: where they show what it does. */
export function shownValues(tried: Tried, sliders: Sliders): Values {
  const shown = tried._tag === "preset" ? undefined : tried.shown;
  return Record.map(sliders, (slider, name) => shown?.[name] ?? slider.default);
}

/** The photo with it, and with nothing else. */
export function triedGraph(
  tried: Tried,
  values: Values,
  effect: AddedEffect | null = null,
): Graph {
  if (tried._tag === "preset") {
    const { strength = PresetSliders.strength.default } = values;
    return [{ ...globalLayer, modules: tried.modules, opacity: strength }];
  }
  // The marketplace has ids of its own for what people share.
  const id = effect?.declaration.id ?? tried.id;
  return [{ ...globalLayer, modules: { [id]: values } }];
}

/** The same without it. */
export const untriedGraph: Graph = [globalLayer];
