import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../../lib/effects/own-effects";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { presetsAtom } from "../../lib/presets/presets";

/** Adds a plugin of the marketplace, and says whether it is here. */
export function useInstall(listed: ListedPlugin): {
  readonly isAdded: boolean;
  /** What became of it, if it is an effect. */
  readonly own: OwnEffect | undefined;
  readonly install: () => void;
} {
  const [presets, changePresets] = useAtom(presetsAtom);
  const changeEffects = useAtomSet(effectActionAtom);
  const effects = useAtomValue(ownEffectsAtom);
  if (listed._tag === "preset") {
    return {
      isAdded: presets.some(({ origin }) => origin === listed.id),
      own: undefined,
      install: () => changePresets({ _tag: "install", preset: listed }),
    };
  }
  const own = effects.find(({ origin }) => origin?.id === listed.id);
  return {
    isAdded: own !== undefined,
    own,
    install: () => changeEffects({ _tag: "install", listed }),
  };
}
