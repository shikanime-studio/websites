import { Option, Schema } from "effect";
import { make, writable } from "effect/reactivity/Atom";
import { attempt } from "./attempt";
import { AutocropSchema } from "./crop/autocrop";
import { FinishSchema } from "./finish/finish";
import { OrderSchema } from "./library/order";
import { StoredPartSchema } from "./workspace/stored-grid";
import { ToolGroupSchema } from "./workspace/tool-groups";

const Flag = Schema.optional(Schema.Boolean);

/** Where the panels are, under a name of the user's own. */
const SavedLayoutSchema = Schema.Struct({
  name: Schema.String,
  grid: StoredPartSchema,
});
export type SavedLayout = typeof SavedLayoutSchema.Type;

/** What fade remembers between sessions. */
export const SettingsSchema = Schema.Struct({
  /**
   * For each place, where its panels are around the photo. It was `layouts`
   * until all places had one plan, so that everyone starts from that once.
   */
  grids: Schema.optional(Schema.Record(Schema.String, StoredPartSchema)),
  /** For each place, those to go back to, oldest first. */
  savedLayouts: Schema.optional(
    Schema.Record(Schema.String, Schema.Array(SavedLayoutSchema)),
  ),
  /** In which order the photos of every place are. */
  libraryOrder: Schema.optional(OrderSchema),
  /** Whether they are put together by scene. */
  libraryScenes: Flag,
  /** How photos are cropped by themselves. */
  autocrop: Schema.optional(AutocropSchema),
  /** What is done to a shoot in one go. */
  finish: Schema.optional(FinishSchema),
  /** What a phone has under the photo: the others, or the presets. */
  underPhoto: Schema.optional(Schema.Literals(["photos", "presets"])),
  /** Ids of the presets to have first. */
  favoritePresets: Schema.optional(Schema.Array(Schema.String)),
  sidebarSectionCollapsedInfo: Flag,
  sidebarSectionCollapsedProject: Flag,
  sidebarSectionCollapsedCrop: Flag,
  sidebarSectionCollapsedRetouch: Flag,
  sidebarSectionCollapsedReshape: Flag,
  sidebarSectionCollapsedStep: Flag,
  sidebarSectionCollapsedPresets: Flag,
  sidebarSectionCollapsedCopy: Flag,
  sidebarSectionCollapsedSort: Flag,
  sidebarSectionCollapsedMatch: Flag,
  sidebarSectionCollapsedFinish: Flag,
  sidebarSectionCollapsedOwnEffects: Flag,
  sidebarSectionCollapsedDrive: Flag,
  sidebarSectionCollapsedCamera: Flag,
  sidebarSectionCollapsedGroupedFiles: Flag,
  /** The groups of tools that differ from those that Fade starts with. */
  toolGroups: Schema.optional(Schema.Array(ToolGroupSchema)),
  /** The one that the tools show. */
  shownGroup: Schema.optional(Schema.String),
  /** Whether a rendering module is unfolded, for those that were switched. */
  openModules: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)),
  /** What the user knows by now that this browser can't do, by id. */
  /** Ids of the rendering modules that are switched off. */
  pluginsOff: Schema.optional(Schema.Array(Schema.String)),
  /** Id of the keymap that is on. Without it, the keys are Fade's own. */
  keymap: Schema.optional(Schema.String),
  /** The model that fills parts of photos, as its provider calls it. */
  fillModel: Schema.optional(Schema.String),
  /** Whether the editor has a panel that says how Fade is doing. */
  troubleshooting: Flag,
  /** Whether the effects that were added are sent to the drive. */
  effectsInDrive: Flag,
  /** Of those, the effects of people that took too long to draw. */
  pluginsSlow: Schema.optional(Schema.Array(Schema.String)),
});

export type Settings = typeof SettingsSchema.Type;
export type SettingId = keyof Settings;

/** The subset of settings holding booleans (panel collapse flags). */
export type BooleanSettingId = {
  [K in SettingId]: Settings[K] extends boolean | undefined ? K : never;
}[SettingId];

const SETTINGS_KEY = "fade-settings";

const storage = (): Storage | null =>
  typeof window === "undefined" ? null : window.localStorage;

const FieldsSchema = Schema.Record(Schema.String, Schema.Unknown);
type Fields = typeof FieldsSchema.Type;
const isFields = Schema.is(FieldsSchema);

/**
 * Earlier builds persisted through a collection library that wrapped every
 * entry as `{ versionKey, data }`. Read that shape once so existing choices
 * survive, and write the flat shape from now on.
 */
const LegacySchema = Schema.Record(
  Schema.String,
  Schema.Struct({ versionKey: Schema.Unknown, data: Schema.Unknown }),
);
const isLegacy = Schema.is(LegacySchema);
const readFields = Schema.decodeUnknownOption(
  Schema.fromJsonString(FieldsSchema),
);

/** What is stored under a key, or an empty object for what cannot be read. */
export function readStored(
  key: string,
  idName: string,
  valueName: string,
): Fields {
  const stored = Option.getOrElse(
    readFields(storage()?.getItem(key)),
    (): Fields => ({}),
  );
  if (!isLegacy(stored)) return stored;
  return Object.fromEntries(
    Object.values(stored).flatMap(({ data }) => {
      if (!isFields(data)) return [];
      const id = data[idName];
      return typeof id === "string" ? [[id, data[valueName]]] : [];
    }),
  );
}

const storedSettings = () => readStored(SETTINGS_KEY, "id", "value");

/** Each by itself, so that one this Fade does not know costs no other. */
export function readSettings(): Settings {
  const stored = storedSettings();
  return Object.fromEntries(
    Object.entries(SettingsSchema.fields).flatMap(([id, schema]) => {
      if (!Object.hasOwn(stored, id)) return [];
      const read = Schema.decodeUnknownOption(schema)(stored[id]);
      return Option.isSome(read) ? [[id, read.value]] : [];
    }),
  );
}

/**
 * The theme chosen before all apps shared one, once: it is not here after.
 * What is chosen in any app is worth more, so the caller looks there first.
 */
export function takeOldTheme(): "light" | "dark" | undefined {
  const { theme, ...rest } = storedSettings();
  if (theme === undefined) return undefined;
  persist(SETTINGS_KEY, rest);
  return Option.getOrUndefined(
    Schema.decodeUnknownOption(Schema.Literals(["light", "dark"]))(theme),
  );
}

export function persist(key: string, value: unknown): void {
  const store = storage();
  if (!store) return;
  // Storage can be full or blocked; losing a preference is not worth a crash.
  attempt(() => store.setItem(key, JSON.stringify(value)), undefined);
}

export const settingsAtom = make<Settings>(readSettings());

export type SettingAction =
  | {
      readonly [K in Exclude<SettingId, BooleanSettingId>]: {
        readonly _tag: "set";
        readonly id: K;
        readonly value: Settings[K];
      };
    }[Exclude<SettingId, BooleanSettingId>]
  | {
      readonly _tag: "set";
      readonly id: BooleanSettingId;
      readonly value: boolean | undefined;
    };

/** Every setting write goes through here, so persistence cannot be skipped. */
export const settingActionAtom = writable(
  (get) => get(settingsAtom),
  (ctx, action: SettingAction) => {
    const change = { [action.id]: action.value };
    // Over what is stored, which another Fade may have put more in.
    persist(SETTINGS_KEY, { ...storedSettings(), ...change });
    ctx.set(settingsAtom, { ...ctx.get(settingsAtom), ...change });
  },
);
