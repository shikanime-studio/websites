import type { FilesPatience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import {
  NewTransfer,
  OpenedTransfer,
  TransferId,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Context, Effect, Layer, Schema, Struct } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { SortieLineSchema } from "./about";
import {
  NotAllowed,
  NotConnected,
  SortieNotFound,
  StudioFull,
  TransfertAway,
  TransfertFull,
} from "./contract";
import { usualFiles } from "./usual";

/**
 * Sending files to everyone on a sortie, from another app and in someone's name.
 *
 * Sorties makes the link in Transfert and says where the files go. The browser
 * puts them there itself, with `fileUrl` and the key that comes with the link.
 * Nobody on the sortie hears of them before `finish`.
 */

/** A sortie to send to. */
export const SortieChoiceSchema = Schema.Struct({
  ...Struct.pick(SortieLineSchema.fields, ["title", "startsLocal", "place"]),
  /** Which one it is, in the calls below and in `filesPath`. */
  token: Schema.String,
});
export type SortieChoice = typeof SortieChoiceSchema.Type;

export const MostChoices = 50;

/**
 * The files on the page of a sortie. Who has not let Sorties send with Transfert
 * does it there too.
 */
export const filesPath = (token: string) => `/s/${token}#files`;

export const StartSchema = Schema.Struct({
  token: Schema.String,
  /**
   * Made by who sends, so that asking twice makes one link and goes on from
   * where the first time stopped.
   */
  transfer: TransferId,
  files: NewTransfer.fields.files,
});

export const StartedSchema = Schema.Struct({
  ...OpenedTransfer.fields,
  /** What `finish` asks for. */
  delivery: Schema.String,
});
export type Started = typeof StartedSchema.Type;

const StartFailure = Schema.Union([
  SortieNotFound,
  /** They left the sortie, or the link is one of another sortie. */
  NotAllowed,
  /** They have not let Sorties send with Transfert: see `filesPath`. */
  NotConnected,
  TransfertFull,
  StudioFull,
  TransfertAway,
]);

/** For whom an app asks, by their id in Accounts. */
export class FilesCaller extends Context.Service<
  FilesCaller,
  { readonly person: string }
>()("@shikanime-studio/sorties-sdk/FilesCaller") {}

/** Refuses an app that nobody allowed to send to their sorties. */
export class FilesAccess extends RpcMiddleware.Service<
  FilesAccess,
  { provides: FilesCaller }
>()("@shikanime-studio/sorties-sdk/FilesAccess", { error: NotAuthorized }) {}

/** Where Sorties answers the calls below. */
export const filesRpcPath = "/rpc/files";

export class FilesRpcs extends RpcGroup.make(
  /** Those that the person is on, the nearest to today first. */
  Rpc.make("list", {
    success: Schema.Array(SortieChoiceSchema).check(
      Schema.isMaxLength(MostChoices),
    ),
  }),
  Rpc.make("start", {
    payload: StartSchema,
    success: StartedSchema,
    error: StartFailure,
  }),
  /** Shows the files to everyone on the sortie, and tells them once. */
  Rpc.make("finish", {
    payload: { delivery: Schema.String },
    error: NotAllowed,
  }),
).middleware(FilesAccess) {}

/** Who asks, by the token that Accounts gave for it. */
interface Asking {
  readonly token: string;
}

type Unanswered = NotAuthorized | AppAway;

/** Sends to the sorties of someone who allowed the app to do it. */
export class Files extends Context.Service<
  Files,
  {
    readonly list: (
      asked: Asking,
    ) => Effect.Effect<readonly SortieChoice[], Unanswered>;
    /** Makes the link, and says where the files go. */
    readonly start: (
      asked: Asking & { readonly to: typeof StartSchema.Type },
    ) => Effect.Effect<Started, typeof StartFailure.Type | Unanswered>;
    readonly finish: (
      asked: Asking & { readonly delivery: string },
    ) => Effect.Effect<void, NotAllowed | Unanswered>;
  }
>()("@shikanime-studio/sorties-sdk/Files") {}

const away = (cause: unknown) => Effect.fail(new AppAway({ cause }));

/** Asks Sorties, which is at `site`. */
export const layer = ({
  site,
  patience = usualFiles,
}: {
  readonly site: string;
  readonly patience?: FilesPatience;
}) => {
  const url = `${site}${filesRpcPath}`;
  return Layer.succeed(Files, {
    list: Effect.fn("Files.list")(({ token }) =>
      askApp(FilesRpcs, { url, token, within: patience.list }, (sorties) =>
        sorties.list(),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    start: Effect.fn("Files.start")(({ token, to }) =>
      askApp(FilesRpcs, { url, token, within: patience.start }, (sorties) =>
        sorties.start(to),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    finish: Effect.fn("Files.finish")(({ token, delivery }) =>
      askApp(FilesRpcs, { url, token, within: patience.finish }, (sorties) =>
        sorties.finish({ delivery }),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
  });
};
