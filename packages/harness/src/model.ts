import type { Effect } from "effect";
import type { Description, Picture } from "./tool";
import { Schema } from "effect";

/** One use of a tool that a model asks for. */
export const Call = Schema.Struct({
  tool: Schema.String,
  input: Schema.Record(Schema.String, Schema.Json),
});
export type Call = typeof Call.Type;

/** What was said so far, by the person, the model and the tools. */
export type Message =
  | {
      readonly _tag: "Asked";
      readonly text: string;
      readonly pictures?: ReadonlyArray<Picture>;
    }
  | {
      readonly _tag: "Replied";
      readonly text: string;
      readonly calls: ReadonlyArray<Call>;
    }
  | {
      readonly _tag: "Answered";
      readonly tool: string;
      readonly text: string;
      readonly pictures?: ReadonlyArray<Picture>;
      readonly outcome: "done" | "refused";
    };

/** All that a model needs to go on. It remembers nothing itself. */
export interface Turn {
  readonly instructions: string;
  readonly tools: ReadonlyArray<Description>;
  readonly messages: ReadonlyArray<Message>;
}

/** Without calls, the model is done. */
export interface Reply {
  readonly text: string;
  readonly calls: ReadonlyArray<Call>;
}

/** A model gave no reply that can be used. */
export class ModelFailed extends Schema.TaggedError<ModelFailed>()(
  "ModelFailed",
  {
    /**
     * The four before the last are of a provider: it doesn't take the key, or
     * can't now. The last is of an assistant that has a sign-in of its own.
     */
    reason: Schema.Literals([
      "missing",
      "tooLong",
      "unreadable",
      "broken",
      "refused",
      "unpaid",
      "busy",
      "away",
      "signedOut",
    ]),
    message: Schema.String,
  },
) {}

/** What answers, wherever it runs. */
export interface Model {
  readonly id: string;
  /** Whether it is shown pictures. Otherwise it is only told of the words. */
  readonly seesPictures?: boolean;
  readonly reply: (turn: Turn) => Effect.Effect<Reply, ModelFailed>;
}
