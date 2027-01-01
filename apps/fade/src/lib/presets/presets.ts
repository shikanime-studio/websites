import type { ListedPreset } from "@shikanime-studio/effects/listed";
import type { ModuleSettings } from "@shikanime-studio/images";
import type { PeopleEdit } from "../edits/edit-graph";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { ModuleSettingsSchema } from "@shikanime-studio/images";
import { Schema } from "effect";
import { keepAlive, kvs, runtime, writable } from "effect/reactivity/Atom";
import { PeopleEditSchema } from "../edits/edit-graph";
import { agreedAtom } from "../kept/kept-agreed";

/** Settings with a name, to put on any photo. */
export const PresetSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  modules: ModuleSettingsSchema,
  /** What it does to the people in a photo. */
  people: Schema.optionalKey(Schema.Array(PeopleEditSchema)),
  /** What the user keeps it with. */
  group: Schema.optionalKey(Schema.String),
  /** Which preset of the marketplace it is. */
  origin: Schema.optionalKey(Schema.String),
});
export type Preset = typeof PresetSchema.Type;

/** What the settings call it, next to the rendering modules. */
export const presetSwitch = ({ id }: Pick<Preset, "id">): string =>
  `preset.${id}`;

/** What Fade comes with. Its page has their names in every language. */
export const builtinPresets = [
  {
    id: "punchy",
    name: "Punchy",
    modules: {
      light: { contrast: 0.15, highlights: -0.3, shadows: 0.2 },
      color: { vibrance: 0.35 },
    },
  },
  {
    id: "faded",
    name: "Faded film",
    modules: {
      curve: { allBlacks: 0.08, allShadows: 0.03, allWhites: -0.06 },
      color: { saturation: -0.2, temperature: 0.1 },
      colorTone: { shadowsHue: 0.5, shadowsAmount: 0.15 },
    },
  },
  {
    id: "mono",
    name: "Black and white",
    modules: {
      light: { contrast: 0.2 },
      color: { saturation: -1 },
    },
  },
  {
    id: "golden",
    name: "Golden hour",
    modules: {
      color: { temperature: 0.35, vibrance: 0.2 },
      colorTone: { highlightsHue: 0.11, highlightsAmount: 0.25 },
    },
  },
] as const satisfies readonly Preset[];

/** The first free name of its kind, so two presets never read the same. */
export function freeName(name: string, taken: readonly Preset[]): string {
  const names = new Set(taken.map((preset) => preset.name));
  const wanted = name.trim() || "Preset";
  let free = wanted;
  for (let i = 2; names.has(free); i++) free = `${wanted} ${i}`;
  return free;
}

export type PresetAction =
  | {
      readonly _tag: "save";
      readonly name: string;
      readonly modules: ModuleSettings;
      readonly people?: readonly PeopleEdit[];
      readonly group?: string;
    }
  | { readonly _tag: "delete"; readonly id: string }
  | { readonly _tag: "rename"; readonly id: string; readonly name: string }
  /** From another device, under the same id, in place of one that is here. */
  | { readonly _tag: "take"; readonly preset: Preset }
  /** Adds a preset of the marketplace, or its next version in place of it. */
  | { readonly _tag: "install"; readonly preset: FromMarketplace };

/** A preset of the marketplace. */
type FromMarketplace = Pick<ListedPreset, "id" | "modules" | "name">;

/**
 * Kept for as long as the page: when `kvs` is let go and read again soon after,
 * it can go by an old answer, and write the default over what was stored.
 */
const storedPresetsAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-presets",
    schema: Schema.Array(PresetSchema),
    defaultValue: (): readonly Preset[] => [],
  }),
);

/** The presets the user made, oldest first. */
export const presetsAtom = writable(
  (get) => get(storedPresetsAtom),
  (ctx, action: PresetAction) => {
    const presets = ctx.get(storedPresetsAtom);
    if (action._tag === "take") {
      const { preset } = action;
      const isHere = presets.some(({ id }) => id === preset.id);
      ctx.set(
        storedPresetsAtom,
        isHere
          ? presets.map((one) => (one.id === preset.id ? preset : one))
          : [...presets, preset],
      );
      return;
    }
    if (action._tag === "delete") {
      ctx.set(agreedAtom, { _tag: "deleted", key: presetSwitch(action) });
      const others = presets.filter(({ id }) => id !== action.id);
      ctx.set(storedPresetsAtom, others);
      return;
    }
    if (action._tag === "rename") {
      const others = presets.filter(({ id }) => id !== action.id);
      const name = freeName(action.name, [...builtinPresets, ...others]);
      ctx.set(
        storedPresetsAtom,
        presets.map((one) => (one.id === action.id ? { ...one, name } : one)),
      );
      return;
    }
    const install = action._tag === "install";
    const { name: wanted, modules } = install ? action.preset : action;
    const origin = install ? action.preset.id : undefined;
    const old = presets.find((one) => install && one.origin === origin);
    if (old) {
      const now = { ...old, modules };
      ctx.set(
        storedPresetsAtom,
        presets.map((one) => (one === old ? now : one)),
      );
      return;
    }
    const name = freeName(wanted, [...builtinPresets, ...presets]);
    const preset = {
      ...{ id: crypto.randomUUID(), name, modules },
      ...(origin !== undefined && { origin }),
      ...(!install && action.group && { group: action.group }),
      ...(!install && action.people?.length && { people: action.people }),
    };
    ctx.set(storedPresetsAtom, [...presets, preset]);
  },
);
