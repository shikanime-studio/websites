import { TransferId } from "@shikanime-studio/sdk/transfer";
import { Effect, Schema } from "effect";

/** An address of another version of Fade, or a mistyped one, still opens. */
const oneOf = <const Values extends readonly string[]>(values: Values) =>
  Schema.optional(
    Schema.UndefinedOr(Schema.Literals(values)).pipe(
      Schema.catchDecoding(() => Effect.succeedSome(undefined)),
    ),
  );

/**
 * A workspace, or a place that a plugin added. Which those are is only known
 * once plugins run, so `useWorkspace` checks it.
 */
const workspace = Schema.optional(
  Schema.UndefinedOr(Schema.String).pipe(
    Schema.catchDecoding(() => Effect.succeedSome(undefined)),
  ),
);

/** What a page next to the editor knows, to lead back to where one was. */
export const workspaceSearch = Schema.toStandardSchemaV1(
  Schema.Struct({ workspace }),
);

/** The settings, with one of their sections open. */
export const settingsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    section: Schema.optional(
      Schema.UndefinedOr(Schema.String).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
  }),
);

/** The plugins that are here, or those that there are to add. */
export const pluginsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    ...{ workspace, show: oneOf(["marketplace"]) },
    /** One of the marketplace, to try it. */
    plugin: Schema.optional(
      Schema.UndefinedOr(Schema.String).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
  }),
);

export const editorSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    modal: oneOf(["fullscreen", "versions"]),
  }),
);

/**
 * `new` asks for a name and photos at once. `shared` opens the photos of a
 * shared project, for the apps that lead here. `link` takes in the photos behind
 * a link of Transfert, for the shared project when there is one.
 */
export const projectsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    new: Schema.optional(
      Schema.UndefinedOr(Schema.Literal(true)).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
    link: Schema.optional(
      Schema.UndefinedOr(TransferId).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
    shared: Schema.optional(
      Schema.UndefinedOr(Schema.String).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
  }),
);
