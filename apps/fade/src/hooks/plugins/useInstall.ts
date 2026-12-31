import type {
  ListedAction,
  ListedPlugin,
} from "@shikanime-studio/effects/listed";
import { useAtomSet } from "@effect/atom-react";
import { isSharedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { effectActionAtom } from "../../lib/effects/write-effects";
import { presetsAtom } from "../../lib/presets/presets";
import { Client } from "../../rpc/client";

/** Adds a module of the marketplace that nobody has to be asked about. */
export function useInstall(): (
  listed: Exclude<ListedPlugin, ListedAction>,
) => void {
  const changePresets = useAtomSet(presetsAtom);
  const changeEffects = useAtomSet(effectActionAtom);
  const count = useAtomSet(Client.mutation("countAdded"));
  return (listed) => {
    if (listed._tag === "preset") {
      changePresets({ _tag: "install", preset: listed });
    } else {
      changeEffects({ _tag: "install", listed });
    }
    // It is here now, whether or not someone hears of it.
    if (isSharedModule(listed.id)) count({ payload: { module: listed.id } });
  };
}
