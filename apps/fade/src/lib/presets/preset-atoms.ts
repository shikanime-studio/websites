import type { Preset } from "./presets";
import { make, writable } from "effect/reactivity/Atom";
import { editActionAtom, presetStepAtom } from "../edits/edits-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { listPresets } from "./preset-list";
import { presetsAtom, presetSwitch } from "./presets";

/** The presets there are, and the one that the photo has. */

/** Without those that are switched off. */
export const presetListAtom = make((get) => {
  const { favoritePresets = [], pluginsOff = [] } = get(settingsAtom);
  return listPresets(get(presetsAtom), favoritePresets).filter(
    (preset) => !pluginsOff.includes(presetSwitch(preset)),
  );
});

/** Which preset the photo has, and how much of it. */
export const givenPresetAtom = make((get) => {
  const step = get(presetStepAtom);
  return step?.preset === undefined
    ? null
    : { id: step.preset, strength: step.opacity };
});

/** Gives the photo a preset, or none. */
export const givePresetAtom = writable(
  (get) => get(givenPresetAtom),
  (ctx, preset: Preset | null) => {
    if (preset) {
      const { id, name, modules } = preset;
      const given = { preset: id, name, modules };
      ctx.set(editActionAtom, { _tag: "applyPreset", ...given });
    } else if (ctx.get(givenPresetAtom)) {
      ctx.set(editActionAtom, { _tag: "removePreset" });
    }
  },
);

/** Makes a preset a favorite, or no longer. */
export const favorPresetAtom = writable(
  (get) => get(settingsAtom).favoritePresets ?? [],
  (ctx, id: string) => {
    const before = ctx.get(settingsAtom).favoritePresets ?? [];
    const value = before.includes(id)
      ? before.filter((one) => one !== id)
      : [...before, id];
    ctx.set(settingActionAtom, { _tag: "set", id: "favoritePresets", value });
  },
);
