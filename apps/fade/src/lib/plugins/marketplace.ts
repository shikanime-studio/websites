import type { Language } from "@shikanime-studio/design/i18n";
import type {
  ListedAction,
  ListedEffect,
  ListedPlugin,
  ListedPreset,
} from "@shikanime-studio/effects/listed";
import type { OwnAction } from "../actions/own-actions";
import type { OwnEffect } from "../effects/own-effects";
import type { Preset } from "../presets/presets";
import { listedPlugins } from "@shikanime-studio/effects/listed";
import { Equal } from "effect";

/** What the marketplace has, next to what someone already added of it. */

export const listedPresets = listedPlugins.filter(
  (listed): listed is ListedPreset => listed._tag === "preset",
);

/** The line about it, in English where nobody translated it. */
export const aboutIn = ({ about }: ListedPlugin, language: Language): string =>
  about[language] ?? about.en;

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

/** The same for an action, whose code nobody can change here. */
export const actionUpdateFor = (
  { id, source }: Pick<OwnAction, "id" | "source">,
  listed: ListedAction | undefined,
): ListedAction | undefined =>
  listed?.id === id && listed.source !== source ? listed : undefined;
