import { MostSource } from "@shikanime-studio/effects/limits";
import { LookTags } from "@shikanime-studio/effects/tags";
import { ModuleSettingsSchema } from "@shikanime-studio/images/module-settings";
import {
  MostPictures,
  PictureIdSchema,
} from "@shikanime-studio/images/picture-id";
import { Schema } from "effect";

/**
 * What people share from Fade. A module keeps its id, and each time it is sent
 * is one version of it. An admin accepts one for the marketplace, or not. One
 * behind a link is there at once, and nobody looks at it.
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
  /** What the marketplace finds it by. Who has a link needs none. */
  tags: Schema.Array(Schema.Literals(LookTags)).check(Schema.isUnique()),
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

/** Bytes of a picture. The marketplace has little room, and phones load it. */
export const MostPictureBytes = 600_000;

export const PictureContentsSchema = Schema.Uint8ArrayFromBase64.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(MostPictureBytes),
);

/** A picture that an effect draws with, by the id that its source has. */
export const SentPictureSchema = Schema.Struct({
  id: PictureIdSchema,
  contents: PictureContentsSchema,
});
export type SentPicture = typeof SentPictureSchema.Type;

/** For whom a version is: who has its link, or everyone once it is accepted. */
export const Audiences = ["link", "market"] as const;
export type Audience = (typeof Audiences)[number];

export const NewVersionSchema = Schema.Struct({
  module: SharedModuleId,
  audience: Schema.Literals(Audiences),
  words: WordsSchema,
  content: ContentSchema,
  /** Those that the effect draws with, which its source only names. */
  pictures: Schema.optionalKey(
    Schema.Array(SentPictureSchema).check(Schema.isMaxLength(MostPictures)),
  ),
}).check(
  Schema.makeFilter(
    ({ audience, words }) => audience === "link" || words.tags.length > 0,
    { message: "Expected a tag for the marketplace" },
  ),
);
export type NewVersion = typeof NewVersionSchema.Type;

export const VersionStates = [
  "waiting",
  "accepted",
  "returned",
  /** Its author sent another one, or took it back, before anyone looked. */
  "replaced",
  /** For who has its link. Nobody of the studio looked at it. */
  "linked",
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

/** What is behind a link, and whether someone of the studio looked at it. */
export const OpenedModuleSchema = Schema.Struct({
  ...SharedModuleSchema.fields,
  state: Schema.Literals(["accepted", "linked"]),
});
export type OpenedModule = typeof OpenedModuleSchema.Type;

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
  /** The version behind its link, if nobody looked at that one. */
  linked: Schema.NullOr(Schema.Int),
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

/** Everyone can add it already, so its address is the link. */
export class AlreadyOnMarket extends Schema.TaggedError<AlreadyOnMarket>()(
  "AlreadyOnMarket",
  {},
) {}

/** Nothing would change with them, or Fade has no such slider. */
export class UnfitSettings extends Schema.TaggedError<UnfitSettings>()(
  "UnfitSettings",
  {},
) {}

/** Its pictures are not what the effect draws with, or no pictures. */
export class UnfitPictures extends Schema.TaggedError<UnfitPictures>()(
  "UnfitPictures",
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
