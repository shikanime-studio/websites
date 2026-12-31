import { MostSource } from "@shikanime-studio/effects/limits";
import { LookTags } from "@shikanime-studio/effects/tags";
import { ModuleSettingsSchema } from "@shikanime-studio/images/module-settings";
import { Schema } from "effect";

/**
 * What people send to the marketplace from Fade. A module keeps its id, and
 * each time it is sent is one version of it, which an admin accepts or not.
 */

/** A text that someone typed, without what is around it. */
const typed = (most: number) =>
  Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(most));

/** More sliders than any effect has. */
const MostShown = 64;

export const longest = { name: 60, author: 60, about: 160, note: 500 } as const;

export const Note = typed(longest.note);

/** The device that sends it makes it up, so that trying again adds nothing. */
export const SharedModuleId = Schema.String.check(Schema.isUUID());

/** Whether someone shared it, by its id. Those in the code of Fade have a name. */
export const isSharedModule = Schema.is(SharedModuleId);

export const WordsSchema = Schema.Struct({
  name: typed(longest.name),
  /** What its author wants to be called, which everyone sees. */
  author: typed(longest.author),
  /** What it does, in one sentence, in any language. */
  about: typed(longest.about),
  tags: Schema.Array(Schema.Literals(LookTags)).check(
    Schema.isMinLength(1),
    Schema.isUnique(),
  ),
});
export type SharedWords = typeof WordsSchema.Type;

/** Where the sliders of an effect are in its picture: a few names, not a text. */
const ShownSliders = Schema.Record(
  Schema.String.check(Schema.isMaxLength(longest.name)),
  Schema.Finite,
).check(Schema.isMaxProperties(MostShown));

/**
 * An effect is only a text here. What it does shows where it is made, which is
 * in the seal, on the device of who sends, reviews or adds it.
 */
export const ContentSchema = Schema.Union([
  Schema.TaggedStruct("effect", {
    source: Schema.String.check(
      Schema.isMinLength(1),
      Schema.isMaxLength(MostSource),
    ),
    shown: Schema.optionalKey(ShownSliders),
  }),
  /** Its server looks at the settings too, as only Fade knows its sliders. */
  Schema.TaggedStruct("preset", { modules: ModuleSettingsSchema }),
]);
export type SharedContent = typeof ContentSchema.Type;

/** What was accepted may know another Fade: it is read with less in mind. */
export const KeptContentSchema = Schema.Union([
  Schema.TaggedStruct("effect", {
    source: Schema.String,
    shown: Schema.optionalKey(ShownSliders),
  }),
  Schema.TaggedStruct("preset", { modules: ModuleSettingsSchema }),
]);
export type KeptContent = typeof KeptContentSchema.Type;

export const NewVersionSchema = Schema.Struct({
  module: SharedModuleId,
  words: WordsSchema,
  content: ContentSchema,
});
export type NewVersion = typeof NewVersionSchema.Type;

export const VersionStates = [
  "waiting",
  "accepted",
  "returned",
  /** Its author sent another one, or took it back, before anyone looked. */
  "replaced",
] as const;

const version = {
  module: Schema.String,
  number: Schema.Int,
  words: WordsSchema,
  content: KeptContentSchema,
};

/** One that everyone can add, as its last accepted version says. */
export const SharedModuleSchema = Schema.Struct({
  ...version,
  /** How many times it was added. Nobody knows by whom. */
  added: Schema.Int,
});
export type SharedModule = typeof SharedModuleSchema.Type;

/** One that an admin stopped, on every device that has it, and why. */
export const StoppedModuleSchema = Schema.Struct({
  module: Schema.String,
  reason: Schema.String,
});
export type StoppedModule = typeof StoppedModuleSchema.Type;

export const MarketSchema = Schema.Struct({
  modules: Schema.Array(SharedModuleSchema),
  stopped: Schema.Array(StoppedModuleSchema),
});
export type Market = typeof MarketSchema.Type;

/** One of the person who asks, and how its last version fared. */
export const SentModuleSchema = Schema.Struct({
  module: Schema.String,
  number: Schema.Int,
  words: WordsSchema,
  state: Schema.Literals(VersionStates),
  /** What the admin wrote who sent it back. */
  note: Schema.NullOr(Schema.String),
  /** The version that everyone can add, if there is one. */
  shown: Schema.NullOr(Schema.Int),
  /** Why an admin stopped it, if one did. */
  stopped: Schema.NullOr(Schema.String),
  added: Schema.Int,
});
export type SentModule = typeof SentModuleSchema.Type;

/** One that waits, next to the version that everyone has now. */
export const WaitingVersionSchema = Schema.Struct({
  ...version,
  /** In milliseconds. */
  sentAt: Schema.Number,
  before: Schema.NullOr(
    Schema.Struct({
      number: Schema.Int,
      words: WordsSchema,
      content: KeptContentSchema,
    }),
  ),
});
export type WaitingVersion = typeof WaitingVersionSchema.Type;

export const ReviewSchema = Schema.Struct({
  waiting: Schema.Array(WaitingVersionSchema),
  /** Those that people reported, and what they said. */
  reported: Schema.Array(
    Schema.Struct({
      module: Schema.String,
      name: Schema.String,
      reasons: Schema.Array(Schema.String),
    }),
  ),
  stopped: Schema.Array(
    Schema.Struct({ ...StoppedModuleSchema.fields, name: Schema.String }),
  ),
});
export type Review = typeof ReviewSchema.Type;

/** It isn't there, or belongs to someone else. */
export class SharedModuleNotFound extends Schema.TaggedError<SharedModuleNotFound>()(
  "SharedModuleNotFound",
  {},
) {}

/** An admin stopped it, so there is no next version of it. */
export class SharedModuleStopped extends Schema.TaggedError<SharedModuleStopped>()(
  "SharedModuleStopped",
  {},
) {}

/** Nothing would change with them, or Fade has no such slider. */
export class UnfitSettings extends Schema.TaggedError<UnfitSettings>()(
  "UnfitSettings",
  {},
) {}

/** They share as many as one person can. */
export class SharesTooMany extends Schema.TaggedError<SharesTooMany>()(
  "SharesTooMany",
  {},
) {}

/** Its author sent another one, or another admin was first. */
export class NoLongerWaiting extends Schema.TaggedError<NoLongerWaiting>()(
  "NoLongerWaiting",
  {},
) {}

export class NotAnAdmin extends Schema.TaggedError<NotAnAdmin>()(
  "NotAnAdmin",
  {},
) {}

/** Accounts did not say whether they are an admin. */
export class RoleUnknown extends Schema.TaggedError<RoleUnknown>()(
  "RoleUnknown",
  {},
) {}
