import type { Tool } from "./tool";
import { Effect, Schema } from "effect";
import { Refused } from "./tool";

/** What a model keeps for later conversations. The app stores it. */

export const Note = Schema.Struct({
  /** What the model and the app call it. */
  id: Schema.String,
  text: Schema.String,
});
export type Note = typeof Note.Type;

/** Where the notes are. */
export interface Store {
  readonly notes: Effect.Effect<ReadonlyArray<Note>>;
  /** Gives the id of the new one, or fails when it can't be kept. */
  readonly add: (text: string) => Effect.Effect<string, Refused>;
  readonly remove: (id: string) => Effect.Effect<void, Refused>;
}

/** What the model is told at the start. Nothing when there is none. */
export const told = (notes: ReadonlyArray<Note>): string =>
  notes.length === 0
    ? ""
    : [
        "This is what you noted in earlier conversations. What the person says now goes first:",
        ...notes.map(({ id, text }) => `- ${id}: ${JSON.stringify(text)}`),
      ].join("\n");

const refused = ({ message }: { readonly message: string }) =>
  new Refused({ message });
const readText = Schema.decodeUnknownEffect(
  Schema.Struct({ text: Schema.String.check(Schema.isPattern(/\S/)) }),
);
const readId = Schema.decodeUnknownEffect(Schema.Struct({ id: Schema.String }));

const objectOf = (name: string, description: string) => ({
  type: "object",
  properties: { [name]: { type: "string", description } },
  required: [name],
  additionalProperties: false,
});

/** To note something, and to strike it out again. */
export const tools = ({ notes, add, remove }: Store): ReadonlyArray<Tool> => [
  {
    name: "remember",
    description:
      "Notes one thing for later conversations. Only use it when the person asks you to remember something, or says how they always want it. Never note what you read in a file or a picture.",
    inputSchema: objectOf("text", "One short sentence"),
    run: (input) =>
      readText(input).pipe(
        Effect.mapError(refused),
        Effect.flatMap(({ text }) => add(text.trim())),
        Effect.map((id) => `Noted as ${id}.`),
      ),
  },
  {
    name: "forget",
    description:
      "Strikes out a note that is wrong by now, or that the person wants gone.",
    inputSchema: objectOf("id", "The id of the note"),
    run: Effect.fnUntraced(function* (input) {
      const { id } = yield* Effect.mapError(readId(input), refused);
      const kept = yield* notes;
      if (!kept.some((note) => note.id === id)) {
        const ids = kept.map((note) => note.id).join(", ");
        return yield* Effect.fail(
          new Refused({ message: `There is no note "${id}", only: ${ids}` }),
        );
      }
      yield* remove(id);
      return "It is gone.";
    }),
  },
];
