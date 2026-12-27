import { Option, Schema } from "effect";
import { make, writable } from "effect/reactivity/Atom";
import { Panels } from "./workspace/panels";

/** What fade remembers between sessions. */
export const ThemeSchema = Schema.Literals(["dark", "light"]);
export type Theme = typeof ThemeSchema.Type;

export const CommandSchema = Schema.Literals([
  "navigateNext",
  "navigatePrevious",
  "selectFirst",
  "selectLast",
  "zoomIn",
  "zoomOut",
  "toggleZoom",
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
};

const Flag = Schema.optional(Schema.Boolean);
const Stack = Schema.Array(Schema.Literals(Panels));

export const SettingsSchema = Schema.Struct({
  theme: Schema.optional(ThemeSchema),
  /** Which panels are shown. One that was never switched fits the window. */
  panels: Schema.optional(
    Schema.Struct({
      versions: Flag,
      steps: Flag,
      scopes: Flag,
      photos: Flag,
      tools: Flag,
    }),
  ),
  /** Which panels are where. Those it does not name are where they start. */
  arrangement: Schema.optional(
    Schema.Struct({ left: Stack, right: Stack, bottom: Stack }),
  ),
  /** Ids of the scopes that are shown. Another Fade may know others. */
  scopes: Schema.optional(Schema.Array(Schema.String)),
  sidebarSectionCollapsedInfo: Flag,
  sidebarSectionCollapsedProject: Flag,
  sidebarSectionCollapsedCrop: Flag,
  sidebarSectionCollapsedRetouch: Flag,
  sidebarSectionCollapsedStep: Flag,
  sidebarSectionCollapsedPresets: Flag,
  sidebarSectionCollapsedCopy: Flag,
  sidebarSectionCollapsedDrive: Flag,
  sidebarSectionCollapsedCamera: Flag,
  sidebarSectionCollapsedGroupedFiles: Flag,
  /** Which groups of tools are open in Edit, for those that were switched. */
  openGroups: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)),
  /** Ids of the rendering modules whose section is closed. */
  collapsedModules: Schema.optional(Schema.Array(Schema.String)),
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
});

const SETTINGS_KEY = "fade-settings";
const KEYMAPS_KEY = "fade-keymaps";

const storage = (): Storage | null =>
  typeof window === "undefined" ? null : window.localStorage;

/**
 * Earlier builds persisted through a collection library that wrapped every
 * entry as `{ versionKey, data }`. Read that shape once so existing choices
 * survive, and write the flat shape from now on.
 */
function legacyEntries(raw: unknown): Array<unknown> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const values = Object.values(raw as Record<string, unknown>);
  if (values.length === 0) return null;
  const wrapped = values.every(
    (entry) =>
      typeof entry === "object" &&
      entry !== null &&
      "versionKey" in entry &&
      "data" in entry,
  );
  return wrapped
    ? values.map((entry) => (entry as { data: unknown }).data)
    : null;
}

/** What is stored under a key, or an empty object for what cannot be read. */
function readStored(key: string, idName: string, valueName: string): unknown {
  const text = storage()?.getItem(key) ?? "{}";
  const raw = Option.getOrElse(
    Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))(text),
    () => ({}),
  );
  const entries = legacyEntries(raw);
  if (!entries) return raw;
  return Object.fromEntries(
    entries.flatMap((entry) => {
      const fields = new Object(entry) as Record<string, unknown>;
      const id = fields[idName];
      return typeof id === "string" ? [[id, fields[valueName]]] : [];
    }),
  );
}

export const readSettings = (): Settings =>
  Option.getOrElse(
    Schema.decodeUnknownOption(SettingsSchema)(
      readStored(SETTINGS_KEY, "id", "value"),
    ),
    () => ({}),
  );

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

export type SettingAction = {
  readonly [K in SettingId]: {
    readonly _tag: "set";
    readonly id: K;
    readonly value: Settings[K];
  };
}[SettingId];

/** Every setting write goes through here, so persistence cannot be skipped. */
export const settingActionAtom = writable(
  (get) => get(settingsAtom),
  (ctx, action: SettingAction) => {
    const next: Settings = {
      ...ctx.get(settingsAtom),
      [action.id]: action.value,
    };
    persist(SETTINGS_KEY, next);
    ctx.set(settingsAtom, next);
  },
);

export const keymapsAtom = make<Record<Command, string>>(readKeymaps());

/** The binding for a command, falling back to the shipped default. */
export const keyFor = (
  keymaps: Record<Command, string>,
  command: Command,
): string => keymaps[command] ?? DEFAULT_KEYMAP[command];
