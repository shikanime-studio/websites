import type { Preset } from "./presets";
import { make, writable } from "effect/reactivity/Atom";
import {
  editActionAtom,
  pointedPresetAtom,
  presetStepAtom,
} from "../edits/edits-atoms";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { listPresets } from "./preset-list";
import { presetsAtom, presetSwitch } from "./presets";

/** The presets there are, and the one that the photo has. */

/** Without those that are switched off. */
export const presetListAtom = make((get) => {
  const { favoritePresets = [] } = get(settingsAtom);
  const pluginsOff = get(pluginsOffAtom);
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

/** How strong the preset on screen is, also while another one is pointed at. */
export const shownStrengthAtom = make((get): number | null => {
  const given = get(givenPresetAtom);
  const pointed = get(pointedPresetAtom);
  if (!given) return null;
  if (pointed === null || pointed === "given") return given.strength;
  return pointed === "none" ? 0 : 1;
});

/** Gives the photo a preset, or none. */
export const givePresetAtom = writable(
  (get) => get(givenPresetAtom),
  (ctx, preset: Preset | null) => {
    if (preset) {
      const { id, name, modules, people } = preset;
      const given = { preset: id, name, modules, ...(people && { people }) };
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
