import type { Effect } from "effect";
import { Schema } from "effect";

/** What is told to a model about a tool. */
export const Description = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  /** A JSON Schema of an object. */
  inputSchema: Schema.Record(Schema.String, Schema.Unknown),
});
export type Description = typeof Description.Type;

/** A tool refused what it was asked. The message is for the model to read. */
export class Refused extends Schema.TaggedError<Refused>()("Refused", {
  message: Schema.String,
}) {}

/** Something that a model can do in an app. */
export interface Tool extends Description {
  /** Reads the input itself, since it comes from a model. */
  readonly run: (input: unknown) => Effect.Effect<string, Refused>;
}
