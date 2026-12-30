import { Effect, Schema } from "effect";

/** What does not fit is left out, and the page still opens. */
const orNothing = <A extends Schema.Top>(schema: A) =>
  Schema.optional(
    Schema.UndefinedOr(schema).pipe(
      Schema.catchDecoding(() => Effect.succeedSome(undefined)),
    ),
  );

/** What the address of the settings can say. */
export const settingsSearch = Schema.Struct({
  /** The section that is open. */
  section: orNothing(Schema.String),
  /** How connecting a Google Drive went, which leads back here. */
  google: orNothing(Schema.Literal("refused")),
});
