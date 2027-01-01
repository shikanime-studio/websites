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

/** A picture as MCP, ACP and the providers all take it. */
export const Picture = Schema.Struct({
  /** Its bytes, in Base64. */
  data: Schema.String,
  mimeType: Schema.String,
});
export type Picture = typeof Picture.Type;

/** What a tool answers when words alone don't do. */
export interface Shown {
  readonly text: string;
  readonly pictures: ReadonlyArray<Picture>;
}

/** Something that a model can do in an app. */
export interface Tool extends Description {
  /** Reads the input itself, since it comes from a model. */
  readonly run: (input: unknown) => Effect.Effect<string | Shown, Refused>;
}
