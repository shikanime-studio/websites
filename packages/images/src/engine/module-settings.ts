import { Schema } from "effect";

/** What an overlay asks of the plugins, by plugin id then parameter name. */
export const ModuleSettingsSchema = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.Finite),
);
export type ModuleSettings = typeof ModuleSettingsSchema.Type;
