import type { Language } from "@shikanime-studio/design/i18n";
import type {
  ListedEffect,
  ListedPlugin,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { Equal } from "effect";

/** What the marketplace has, next to what someone already added of it. */

const Blank = /\s+/;

export const listedEffects = listedPlugins.filter(
  (listed): listed is ListedEffect => listed._tag === "effect",
);
export const listedPresets = listedPlugins.filter(
  (listed): listed is ListedPreset => listed._tag === "preset",
);

/** The kinds of plugins that can be looked at by themselves. */
export const Kinds = ["all", "preset", "effect"] as const;
export type Kind = (typeof Kinds)[number];

/** The line about it, in English where nobody translated it. */
export const aboutIn = ({ about }: ListedPlugin, language: Language): string =>
  about[language] ?? about.en;

/** Those of a kind that every word of a search is somewhere in. */
export function searchListed(
  listed: readonly ListedPlugin[],
  { query, kind }: { readonly query: string; readonly kind: Kind },
  language: Language,
): readonly ListedPlugin[] {
  const words = query.toLowerCase().split(Blank);
  return listed.filter((one) => {
    if (kind !== "all" && one._tag !== kind) return false;
    const said = [one.name, one.author, aboutIn(one, language)]
      .join(" ")
      .toLowerCase();
    return words.every((word) => said.includes(word));
  });
}

/** The marketplace's version of an effect, when it is not the one here. */
export const updateFor = (
  { origin }: OwnEffect,
  listed: readonly ListedEffect[],
): ListedEffect | undefined =>
  origin &&
  listed.find(({ id, source }) => id === origin.id && source !== origin.source);

/** The same for a preset. Nobody can change the settings of one that is here. */
export const presetUpdateFor = (
  { origin, modules }: Preset,
  listed: readonly ListedPreset[],
): ListedPreset | undefined =>
  listed.find(
    (preset) => preset.id === origin && !Equal.equals(preset.modules, modules),
  );
