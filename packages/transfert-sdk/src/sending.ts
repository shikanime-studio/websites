import type { Duration } from "effect";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Context, Effect, Layer, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { EmailLink, Recipient } from "./recipients";
import { fileUrl, NewTransfer, OpenedTransfer, TransferId } from "./transfer";
import { usualPatience } from "./usual";

/**
 * What Transfert does for the other apps: sending files in someone's name.
 *
 * An app opens a transfer and says what will be in it, then puts each file in
 * its place at `fileUrl`: a file is larger than what fits in a call, so it goes
 * there as a plain stream of bytes. An app only ever sees the transfers that it
 * opened.
 */

export { NotAuthorized };

/** The live transfers of this person hold as much as they can. */
export class NoRoom extends Schema.TaggedError<NoRoom>()("NoRoom", {}) {}

/** The transfers of everyone together do, so removing some may not help. */
export class StudioFull extends Schema.TaggedError<StudioFull>()(
  "StudioFull",
  {},
) {}

/** The link has other files behind it than those that are asked for now. */
export class OtherFiles extends Schema.TaggedError<OtherFiles>()(
  "OtherFiles",
  {},
) {}

/** The link was revoked, its time is over, or this app never made it. */
export class LinkGone extends Schema.TaggedError<LinkGone>()(
  "LinkGone",
  {},
  { httpApiStatus: 404 },
) {}

/** The person that the app sends for, and the app. */
export class Sender extends Context.Service<
  Sender,
  {
    /** By their id in Transfert. */
    readonly userId: string;
    /** By their id in Accounts. */
    readonly subject: string;
    readonly app: string;
  }
>()("@shikanime-studio/transfert-sdk/Sender") {}

/** Refuses an app that nobody allowed to send. */
export class SendingAccess extends RpcMiddleware.Service<
  SendingAccess,
  { provides: Sender }
>()("@shikanime-studio/transfert-sdk/SendingAccess", {
  error: NotAuthorized,
}) {}

/** Where Transfert answers the calls below. */
export const sendingPath = "/rpc/sending";

export class SendingRpcs extends RpcGroup.make(
  Rpc.make("open", {
    payload: NewTransfer,
    success: OpenedTransfer,
    error: Schema.Union([NoRoom, StudioFull, TooFast, OtherFiles]),
  }),
  /** Emails a link, and says how it went for each address. */
  Rpc.make("email", {
    payload: { id: TransferId, ...EmailLink.fields },
    success: Schema.Array(Recipient),
    error: LinkGone,
  }),
  /** Nothing happens when it is gone already. */
  Rpc.make("revoke", { payload: { id: TransferId } }),
).middleware(SendingAccess) {}

/** Who sends, by the token that Accounts gave for it. */
interface Asking {
  readonly token: string;
}

/** One file, for its place behind a link. */
export interface StoredFile {
  readonly id: string;
  readonly position: number;
  readonly size: number;
  readonly body: ReadableStream<Uint8Array>;
}

/** Sends files, for someone who allowed the app to do it. */
export class Sending extends Context.Service<
  Sending,
  {
    /** Makes room for the files behind a new link. */
    readonly open: (
      asked: Asking & (typeof NewTransfer)["Type"],
    ) => Effect.Effect<
      (typeof OpenedTransfer)["Type"],
      NoRoom | StudioFull | TooFast | OtherFiles | NotAuthorized | AppAway
    >;
    /** Puts one file in its place. Doing it again changes nothing. */
    readonly store: (
      asked: Asking & StoredFile,
    ) => Effect.Effect<void, NotAuthorized | AppAway>;
    /** Emails a link, and says how it went for each address. */
    readonly email: (
      asked: Asking & { readonly id: string } & (typeof EmailLink)["Type"],
    ) => Effect.Effect<
      readonly (typeof Recipient)["Type"][],
      LinkGone | NotAuthorized | AppAway
    >;
    /** Takes the files back. The link then leads nowhere. */
    readonly revoke: (
      asked: Asking & { readonly id: string },
    ) => Effect.Effect<void, NotAuthorized | AppAway>;
  }
>()("@shikanime-studio/transfert-sdk/Sending") {}

const asAway = (cause: unknown) => new AppAway({ cause });
const away = (cause: unknown) => Effect.fail(asAway(cause));

const storeAt = (site: string) =>
  Effect.fn("Sending.store")(function* ({ token, id, position, size, body }) {
    const send = yield* FetchHttpClient.Fetch;
    // Passed on as it comes in: a file is larger than what fits in memory.
    const request: RequestInit & { duplex: "half" } = {
      method: "PUT",
      headers: {
        authorization: `Bearer ${token}`,
        "content-length": String(size),
      },
      body,
      duplex: "half",
    };
    const { ok, status } = yield* Effect.tryPromise({
      try: (signal) =>
        send(fileUrl(site, id, position), { ...request, signal }),
      catch: asAway,
    });
    if (status === 401) return yield* new NotAuthorized();
    if (!ok) return yield* asAway(status);
  });

/** Asks Transfert, which is at `site`. */
export const layer = ({
  site,
  within = usualPatience,
}: {
  readonly site: string;
  readonly within?: Duration.Input;
}) => {
  const url = `${site}${sendingPath}`;
  return Layer.succeed(Sending, {
    open: Effect.fn("Sending.open")(({ token, ...transfer }) =>
      askApp(SendingRpcs, { url, token, within }, (transfert) =>
        transfert.open(transfer),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    email: Effect.fn("Sending.email")(({ token, ...link }) =>
      askApp(SendingRpcs, { url, token, within }, (transfert) =>
        transfert.email(link),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    revoke: Effect.fn("Sending.revoke")(({ token, id }) =>
      askApp(SendingRpcs, { url, token, within }, (transfert) =>
        transfert.revoke({ id }),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    store: storeAt(site),
  });
};
