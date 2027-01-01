import type { ModuleSettings, RenderPlugin } from "@shikanime-studio/images";
import { crop, isActive, overlaysOf } from "@shikanime-studio/images";
import { Equal } from "effect";
import { make, withEquality, writable } from "effect/reactivity/Atom";
import { isCroppingAtom, overlaysAtom } from "../edits/edits-atoms";
import { addedPluginsAtom } from "../effects/own-effect-atoms";
import { slowEffectsAtom } from "../effects/slow-effects";
import { usesPeople } from "../people/people";
import { settingActionAtom } from "../settings";
import { keymapAtom } from "../shortcuts/keymap-atoms";
import { findKeymap } from "../shortcuts/keymaps";
import { pluginsOffAtom, switchedOffAtom } from "./off-atoms";
import { hasPeopleAtom, pluginIdsAtom } from "./plugin-atoms";
import { plugins } from "./plugins";

/** Switching plugins on and off, and what that leaves out of the photo. */

/** Every setting of a switch goes through here. */
export const switchPluginAtom = writable(
  (get) => get(pluginsOffAtom),
  (ctx, { id, isOn }: { readonly id: string; readonly isOn: boolean }) => {
    if (findKeymap(id)) {
      // One takes the place of another.
      if (isOn || ctx.get(keymapAtom)?.id === id) {
        ctx.set(keymapAtom, isOn ? id : undefined);
      }
      return;
    }
    const others = ctx.get(switchedOffAtom).filter((one) => one !== id);
    ctx.set(settingActionAtom, {
      _tag: "set",
      id: "pluginsOff",
      value: isOn ? others : [...others, id],
    });
    if (isOn && ctx.get(slowEffectsAtom).includes(id)) {
      ctx.set(slowEffectsAtom, { ids: [id], isSlow: false });
    }
    if (id === crop.id && !isOn) ctx.set(isCroppingAtom, false);
  },
);

/** What edits ask for that is not drawn, and why. */
export interface LeftOut {
  /** Those that can be switched on. */
  readonly off: readonly RenderPlugin[];
  /** Whether it masks people, and what finds them is off. */
  readonly isWithoutPeople: boolean;
  /** Ids of those that this Fade does not have. */
  readonly unknown: readonly string[];
}

export function leftOutOf(
  used: readonly ModuleSettings[],
  on: readonly string[],
  isWithoutPeople = false,
  added: readonly RenderPlugin[] = [],
): LeftOut {
  const ids = new Set(used.flatMap((modules) => Object.keys(modules)));
  const known = [...plugins, ...added];
  return {
    off: known.filter(
      (plugin) =>
        ids.has(plugin.id) &&
        !on.includes(plugin.id) &&
        used.some((modules) => isActive(plugin, modules)),
    ),
    isWithoutPeople,
    unknown: [...ids].filter((id) => !known.some((one) => one.id === id)),
  };
}

/** Of the photo on screen. It stays the same while a slider moves. */
export const leftOutAtom = make((get) => {
  const overlays = get(overlaysAtom);
  return leftOutOf(
    overlaysOf(overlays).map(({ modules }) => modules),
    get(pluginIdsAtom),
    usesPeople(overlays) && !get(hasPeopleAtom),
    get(addedPluginsAtom),
  );
}).pipe(withEquality(Equal.equals));
