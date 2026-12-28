import { Effect, Schema } from "effect";
import { Workspaces } from "./workspace/workspaces";

/** An address of another version of Fade, or a mistyped one, still opens. */
const oneOf = <const Values extends readonly string[]>(values: Values) =>
  Schema.optional(
    Schema.UndefinedOr(Schema.Literals(values)).pipe(
      Schema.catchDecoding(() => Effect.succeedSome(undefined)),
    ),
  );

const workspace = oneOf(Workspaces);

/** What a page next to the editor knows, to lead back to where one was. */
export const workspaceSearch = Schema.toStandardSchemaV1(
  Schema.Struct({ workspace }),
);

/** The plugins that are here, or those that there are to add. */
export const pluginsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({ workspace, show: oneOf(["marketplace"]) }),
);

export const editorSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    modal: oneOf(["fullscreen", "versions", "export"]),
  }),
);

/**
 * `new` asks for a name and photos at once. `shared` opens the photos of a
 * shared project, for the apps that lead here.
 */
export const projectsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    new: Schema.optional(
      Schema.UndefinedOr(Schema.Literal(true)).pipe(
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
