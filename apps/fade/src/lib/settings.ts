import { Option, Schema } from "effect";
import { make, writable } from "effect/reactivity/Atom";
import { OrderSchema } from "./library/order";
import { PartSchema } from "./workspace/grid";

/** What fade remembers between sessions. */
export const CommandSchema = Schema.Literals([
  "navigateNext",
  "navigatePrevious",
  "selectFirst",
  "selectLast",
  "zoomIn",
  "zoomOut",
  "toggleZoom",
  "toggleMask",
  "stars0",
  "stars1",
  "stars2",
  "stars3",
  "stars4",
  "stars5",
  "pick",
  "unmark",
  "reject",
]);
export type Command = typeof CommandSchema.Type;

/** Bindings before the user changes anything. */
export const DEFAULT_KEYMAP: Readonly<Record<Command, string>> = {
  navigateNext: "ArrowRight",
  navigatePrevious: "ArrowLeft",
  selectFirst: "Home",
  selectLast: "End",
  zoomIn: "+",
  zoomOut: "-",
  toggleZoom: "z",
  toggleMask: "o",
  ...{ stars0: "0", stars1: "1", stars2: "2" },
  ...{ stars3: "3", stars4: "4", stars5: "5" },
  ...{ pick: "p", unmark: "u", reject: "x" },
};

const Flag = Schema.optional(Schema.Boolean);
const Stack = Schema.Array(Schema.String);
const Shown = Schema.Record(Schema.String, Schema.Boolean);
const Arranged = Schema.Struct({ left: Stack, right: Stack, bottom: Stack });

/** Where the panels are, under a name of the user's own. */
const SavedLayoutSchema = Schema.Struct({
  name: Schema.String,
  grid: PartSchema,
});
export type SavedLayout = typeof SavedLayoutSchema.Type;

export const SettingsSchema = Schema.Struct({
  /** For each place, where its panels are around the photo. */
  layouts: Schema.optional(Schema.Record(Schema.String, PartSchema)),
  /** For each place, those to go back to, oldest first. */
  savedLayouts: Schema.optional(
    Schema.Record(Schema.String, Schema.Array(SavedLayoutSchema)),
  ),
  /** The same for all places, from before there was a grid. Only read. */
  panels: Schema.optional(Shown),
  arrangement: Schema.optional(Arranged),
  /** In which order the photos of every place are. */
  libraryOrder: Schema.optional(OrderSchema),
  /** Ids of the scopes that are shown. Another Fade may know others. */
  scopes: Schema.optional(Schema.Array(Schema.String)),
  sidebarSectionCollapsedInfo: Flag,
  sidebarSectionCollapsedProject: Flag,
  sidebarSectionCollapsedReleases: Flag,
  sidebarSectionCollapsedCrop: Flag,
  sidebarSectionCollapsedRetouch: Flag,
  sidebarSectionCollapsedReshape: Flag,
  sidebarSectionCollapsedStep: Flag,
  sidebarSectionCollapsedPresets: Flag,
  sidebarSectionCollapsedCopy: Flag,
  sidebarSectionCollapsedSort: Flag,
  sidebarSectionCollapsedMatch: Flag,
  sidebarSectionCollapsedOwnEffects: Flag,
  sidebarSectionCollapsedDrive: Flag,
  sidebarSectionCollapsedCamera: Flag,
  sidebarSectionCollapsedGroupedFiles: Flag,
  /** Which groups of tools are open in Edit, for those that were switched. */
  openGroups: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)),
  /** Ids of the rendering modules whose section is closed. */
  collapsedModules: Schema.optional(Schema.Array(Schema.String)),
  /** What the user knows by now that this browser can't do, by id. */
  warningsSeen: Schema.optional(Schema.Array(Schema.String)),
  /** Ids of the rendering modules that are switched off. */
  pluginsOff: Schema.optional(Schema.Array(Schema.String)),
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

const Key = Schema.optionalKey(Schema.String);
const KeymapSchema = Schema.Struct({
  navigateNext: Key,
  navigatePrevious: Key,
  selectFirst: Key,
  selectLast: Key,
  zoomIn: Key,
  zoomOut: Key,
  toggleZoom: Key,
  toggleMask: Key,
  ...{ stars0: Key, stars1: Key, stars2: Key },
  ...{ stars3: Key, stars4: Key, stars5: Key },
  ...{ pick: Key, unmark: Key, reject: Key },
});

const SETTINGS_KEY = "fade-settings";
const KEYMAPS_KEY = "fade-keymaps";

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
function readStored(key: string, idName: string, valueName: string): Fields {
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

export const readKeymaps = (): Record<Command, string> => ({
  ...DEFAULT_KEYMAP,
  ...Option.getOrElse(
    Schema.decodeUnknownOption(KeymapSchema)(
      readStored(KEYMAPS_KEY, "command", "key"),
    ),
    () => ({}),
  ),
});

function persist(key: string, value: unknown): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked; losing a preference is not worth a crash.
  }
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

export const keymapsAtom = make<Record<Command, string>>(readKeymaps());

/** The binding for a command, falling back to the shipped default. */
export const keyFor = (
  keymaps: Record<Command, string>,
  command: Command,
): string => keymaps[command] ?? DEFAULT_KEYMAP[command];
