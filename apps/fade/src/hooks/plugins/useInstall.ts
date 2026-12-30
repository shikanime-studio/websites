import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import { useAtomSet } from "@effect/atom-react";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { presetsAtom } from "../../lib/presets/presets";

/** Adds a module of the marketplace. */
export function useInstall(): (listed: ListedPlugin) => void {
  const changePresets = useAtomSet(presetsAtom);
  const changeEffects = useAtomSet(effectActionAtom);
  return (listed) =>
    listed._tag === "preset"
      ? changePresets({ _tag: "install", preset: listed })
      : changeEffects({ _tag: "install", listed });
}
