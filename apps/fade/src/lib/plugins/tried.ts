import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { AddedEffect, Graph } from "@shikanime-studio/images";
import { globalLayer } from "../edits/edits";

/** A plugin of the marketplace on a photo, before anyone added it. */

/** Where its sliders are, by their names. */
export type Values = Readonly<Record<string, number>>;

type Sliders = AddedEffect["declaration"]["sliders"];

/** How much of a preset there is. It has no sliders of its own. */
export const PresetSliders = {
  strength: { label: "Strength", default: 1, min: 0, max: 1, step: 0.01 },
} as const satisfies Sliders;

/** What there is to move, or nothing while an effect is still being made. */
export const slidersOf = (
  listed: ListedPlugin,
  effect: AddedEffect | null,
): Sliders =>
  listed._tag === "preset"
    ? PresetSliders
    : (effect?.declaration.sliders ?? {});

/** Where its sliders are at first: where they show what it does. */
export const shownValues = (listed: ListedPlugin, sliders: Sliders): Values =>
  Object.fromEntries(
    Object.entries(sliders).map(([name, slider]) => [
      name,
      listed.shown?.[name] ?? slider.default,
    ]),
  );

/** The photo with it, and with nothing else. */
export function triedGraph(listed: ListedPlugin, values: Values): Graph {
  if (listed._tag === "preset") {
    const { strength = PresetSliders.strength.default } = values;
    return [{ ...globalLayer, modules: listed.modules, opacity: strength }];
  }
  return [{ ...globalLayer, modules: { [listed.id]: values } }];
}

/** The same without it. */
export const untriedGraph: Graph = [globalLayer];
