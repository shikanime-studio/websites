import { orNothing, text } from "@shikanime-studio/foundation/address";
import { TransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Schema } from "effect";
import { Ways } from "./judging/ways";
import { ModuleTags } from "./plugins/module-tags";
import { Middles } from "./workspace/middle-address";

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

/** What the list of modules is narrowed to. A page of one leads back to it. */
export const modulesSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    find: Schema.optional(
      Schema.UndefinedOr(Schema.String).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
    tags: Schema.optional(
      Schema.UndefinedOr(Schema.Array(Schema.Literals(ModuleTags))).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
  }),
);

/** Which module a page of the marketplace has open. */
export const marketSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    module: Schema.optional(
      Schema.UndefinedOr(Schema.String).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    ),
  }),
);

/** What the address asks of such a page. */
export type MarketAsked = Partial<typeof marketSearch.Type>;

/**
 * What is open in a project: in which `desk`, as `desk.ts` has them, the photo, whether `photos` shows that one or all,
 * and with `only` which of them. The photo is an id, never its name: a refresh
 * sends the address to the server, which has no business knowing names of files.
 */
export const editorSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    workspace,
    desk: orNothing(text),
    photos: oneOf(Middles),
    photo: orNothing(text),
    only: orNothing(text),
    modal: oneOf(["fullscreen", "versions", "add", "share", "sortie", "link"]),
    details: oneOf(["open"]),
    way: oneOf(Ways),
  }),
);

/**
 * `new` asks for a name and photos at once. `link` takes in the photos behind a
 * link of Transfert, for the apps that lead here.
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
  }),
);
