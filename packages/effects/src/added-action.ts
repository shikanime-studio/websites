import { SliderSchema } from "@shikanime-studio/images/added-effect";
import { Name, Paragraphs, Words } from "@shikanime-studio/images/names";
import { Schema } from "effect";

/**
 * An action that someone added, as data. It comes from code that nobody here
 * has read. All that it can do is say which sliders to move on the photos that
 * it was started for, and Fade moves them.
 */

/** More photos than anyone changes at once. */
export const MostPhotos = 1000;
const MostSliders = 40;
/** Tools of one photo, and sliders of one tool. */
const MostNames = 200;

/** What an action says of itself. */
export const ActionDeclarationSchema = Schema.Struct({
  id: Name,
  label: Words(40),
  /** The name of a Lucide icon. */
  icon: Schema.optionalKey(Words(40)),
  hint: Schema.optionalKey(Words(300)),
  /** How to go about it, for its page in the guide. */
  guide: Schema.optionalKey(Paragraphs),
  sliders: Schema.optionalKey(
    Schema.Record(Name, SliderSchema).check(
      Schema.isMaxProperties(MostSliders),
    ),
  ),
  fewest: Schema.optionalKey(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: MostPhotos })),
  ),
});
export type ActionDeclaration = typeof ActionDeclarationSchema.Type;

/** By the id of a tool, and then of its slider. */
const SettingsSchema = Schema.Record(
  Name,
  Schema.Record(Name, Schema.Finite).check(Schema.isMaxProperties(MostNames)),
).check(Schema.isMaxProperties(MostNames));

/** What an action is told: how these photos are edited, and nothing else. */
export const ActionRequestSchema = Schema.Struct({
  photos: Schema.Array(Schema.Struct({ settings: SettingsSchema })).check(
    Schema.isBetweenLength(1, MostPhotos),
  ),
  sliders: Schema.Record(Name, Schema.Finite),
});
export type ActionRequest = typeof ActionRequestSchema.Type;

/** What to set on each photo, in their order. */
export const ChangesSchema = Schema.Array(SettingsSchema).check(
  Schema.isMaxLength(MostPhotos),
);
export type Changes = typeof ChangesSchema.Type;
