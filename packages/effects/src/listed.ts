import type { ModuleSettings } from "@shikanime-studio/images";
import { ModuleSettingsSchema } from "@shikanime-studio/images";
import { Paragraphs } from "@shikanime-studio/images/added-effect";
import { Option, Schema } from "effect";
import { LookTags } from "./tags";

/**
 * The plugins in the marketplace. Each is a folder in `listed` that somebody
 * sent and that was looked at before it got there. `about.json` says whose it
 * is. Next to it is either `effect.ts` or `action.ts`, whose code is sealed, or
 * `preset.json`, which only has settings for what Fade comes with.
 */

const Line = Schema.String.pipe(
  Schema.check(Schema.isMinLength(1), Schema.isMaxLength(160)),
);

const Name = Schema.String.pipe(
  Schema.check(Schema.isMinLength(1), Schema.isMaxLength(60)),
);

export const AboutSchema = Schema.Struct({
  /** What an effect or an action calls itself. */
  name: Name,
  author: Name,
  /** What it changes, to find it by. */
  tags: Schema.Array(Schema.Literals(LookTags)).pipe(
    Schema.check(Schema.isMinLength(1), Schema.isUnique()),
  ),
  /** What it does, in one line for each language. */
  about: Schema.Struct({
    en: Line,
    fr: Schema.optionalKey(Line),
    ja: Schema.optionalKey(Line),
  }),
  /** How to go about it, as plain text: a paragraph a line. */
  guide: Schema.optionalKey(
    Schema.Struct({
      en: Paragraphs,
      fr: Schema.optionalKey(Paragraphs),
      ja: Schema.optionalKey(Paragraphs),
    }),
  ),
  /** Where the sliders of an effect are in its picture. */
  shown: Schema.optionalKey(Schema.Record(Schema.String, Schema.Finite)),
});
export type About = typeof AboutSchema.Type;

interface Listed extends About {
  /** Its folder, and the id that an effect itself says. */
  readonly id: string;
}

export interface ListedEffect extends Listed {
  readonly _tag: "effect";
  readonly source: string;
}

/** It changes the edits of photos, once someone lets it. */
export interface ListedAction extends Listed {
  readonly _tag: "action";
  readonly source: string;
}

/** Settings with a name. There is no code in it. */
export interface ListedPreset extends Listed {
  readonly _tag: "preset";
  readonly modules: ModuleSettings;
}

export type ListedPlugin = ListedAction | ListedEffect | ListedPreset;

/** What the files of the folders say, by their paths. */
export interface ListedFiles {
  readonly abouts: Readonly<Record<string, unknown>>;
  readonly actions: Readonly<Record<string, unknown>>;
  readonly effects: Readonly<Record<string, unknown>>;
  readonly presets: Readonly<Record<string, unknown>>;
}

const AboutFile = /about\.json$/;
const Folder = /\/listed\/([^/]+)\//;

const aboutFrom = Schema.decodeUnknownOption(AboutSchema);
const sourceFrom = Schema.decodeUnknownOption(Schema.String);
const presetFrom = Schema.decodeUnknownOption(ModuleSettingsSchema);

/** Puts the files of each folder together, and leaves out what is no plugin. */
export function listPlugins({
  abouts,
  actions,
  effects,
  presets,
}: ListedFiles): readonly ListedPlugin[] {
  return Object.entries(abouts)
    .flatMap(([path, value]): readonly ListedPlugin[] => {
      const id = Folder.exec(path)?.[1];
      const about = Option.getOrNull(aboutFrom(value));
      if (id === undefined || !about) return [];
      const effect = sourceFrom(effects[path.replace(AboutFile, "effect.ts")]);
      if (Option.isSome(effect)) {
        return [{ _tag: "effect", id, source: effect.value, ...about }];
      }
      const action = sourceFrom(actions[path.replace(AboutFile, "action.ts")]);
      if (Option.isSome(action)) {
        return [{ _tag: "action", id, source: action.value, ...about }];
      }
      const modules = presetFrom(
        presets[path.replace(AboutFile, "preset.json")],
      );
      return Option.isSome(modules)
        ? [{ _tag: "preset", id, modules: modules.value, ...about }]
        : [];
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

export const listedPlugins = listPlugins({
  abouts: import.meta.glob("../listed/*/about.json", {
    eager: true,
    import: "default",
  }),
  actions: import.meta.glob("../listed/*/action.ts", {
    eager: true,
    import: "default",
    query: "?raw",
  }),
  effects: import.meta.glob("../listed/*/effect.ts", {
    eager: true,
    import: "default",
    query: "?raw",
  }),
  presets: import.meta.glob("../listed/*/preset.json", {
    eager: true,
    import: "default",
  }),
});
