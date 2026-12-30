import type { Preset } from "./presets";
import { builtinPresets } from "./presets";

/** All presets in one list, and which of them are shown. */

/** Who a preset is from: Fade, the user, or the marketplace. */
export const Sources = ["fade", "own", "marketplace"] as const;
export type Source = (typeof Sources)[number];

export interface ShownPreset extends Preset {
  readonly source: Source;
  readonly isFavorite: boolean;
}

/** Those of the user first, and before all others the favorites. */
export function listPresets(
  presets: readonly Preset[],
  favorites: readonly string[],
): readonly ShownPreset[] {
  const listed = [
    ...presets.map((preset) => ({
      ...preset,
      source:
        preset.origin === undefined
          ? ("own" as const)
          : ("marketplace" as const),
    })),
    ...builtinPresets.map((preset) => ({ ...preset, source: "fade" as const })),
  ].map((preset) => ({ ...preset, isFavorite: favorites.includes(preset.id) }));
  return [
    ...listed.filter(({ isFavorite }) => isFavorite),
    ...listed.filter(({ isFavorite }) => !isFavorite),
  ];
}

/** What can be asked for. A group is one that the user named. */
export type PresetFilter =
  | { readonly _tag: "all" }
  | { readonly _tag: "favorites" }
  | { readonly _tag: "source"; readonly source: Source }
  | { readonly _tag: "group"; readonly group: string };

export const isAsked = (filter: PresetFilter, preset: ShownPreset): boolean => {
  switch (filter._tag) {
    case "all":
      return true;
    case "favorites":
      return preset.isFavorite;
    case "source":
      return preset.source === filter.source;
    case "group":
      return preset.group === filter.group;
  }
};

/** The filters that would show some and hide others, and the one for all. */
export function filtersFor(
  presets: readonly ShownPreset[],
): readonly PresetFilter[] {
  const groups = new Set(presets.flatMap(({ group }) => group ?? []));
  const others: readonly PresetFilter[] = [
    { _tag: "favorites" },
    ...Sources.map((source) => ({ _tag: "source" as const, source })),
    ...Array.from(groups, (group) => ({ _tag: "group" as const, group })),
  ];
  return [
    { _tag: "all" },
    ...others.filter((filter) => {
      const count = presets.filter((preset) => isAsked(filter, preset)).length;
      return count > 0 && count < presets.length;
    }),
  ];
}
