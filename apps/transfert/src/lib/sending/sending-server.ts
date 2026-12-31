import type { Mailer } from "@shikanime-studio/email";
import type { Caller, FindCaller } from "@shikanime-studio/sdk/caller";
import type { Redacted } from "effect";
import type { AllowedPolicy, EmailPolicy } from "../policy";
import type { Stores } from "../stores";
import type { OpenedTransfer, SendingRules } from "../transfer-store";
import type { ProfileType } from "./person";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Signature } from "@shikanime-studio/std";
import { usualDetails } from "@shikanime-studio/transfert-sdk/details";
import {
  LinkGone,
  NoRoom,
  NotAuthorized,
  OtherFiles,
  Sender,
  SendingAccess,
  SendingRpcs,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import { and, eq } from "drizzle-orm";
import { Context, Duration, Effect, Layer } from "effect";
import { transfers, users } from "../../schema";
import { emailLink } from "../emails/link-email";
import { removeTransfers } from "../remove-transfers";
import { findTransfer, takeTransfer } from "../transfer-store";
import { personOf } from "./person";

export interface SendingOptions extends Stores, SendingRules {
  /** Which app asks and for whom, from the headers of a request. */
  readonly callerOf: FindCaller;
  /** What Accounts says of that person. */
  readonly profileOf: (caller: Caller) => Promise<ProfileType | null>;
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
  /** Where Transfert is, for the links in its emails. */
  readonly site: string;
  readonly emails: EmailPolicy;
  /** Only this server knows it. */
  readonly secret: Redacted.Redacted;
  /** What sends emails, or nothing while there is no service for it. */
  readonly mailer: Layer.Layer<Mailer.Mailer> | Layer.Layer<never>;
  /** The same bytes, which fail when they are not `size` of them. */
  readonly sized: (
    body: ReadableStream<Uint8Array>,
    size: number,
  ) => Parameters<R2Bucket["put"]>[1] | Promise<Uint8Array>;
}

class SendingServer extends Context.Service<SendingServer, SendingOptions>()(
  "@shikanime-studio/transfert/SendingServer",
) {}

/** The app that asks, and who it asks for. */
const senderOf = Effect.fnUntraced(function* (
  headers: Headers,
  { db, callerOf, profileOf }: SendingOptions,
) {
  const caller = yield* Effect.orDie(callerOf(headers));
  if (!caller) return null;
  const userId = yield* Effect.promise(() =>
    personOf(db, caller.subject, () => profileOf(caller)),
  );
  return userId === null
    ? null
    : { userId, subject: caller.subject, app: caller.app };
});

/** The files that this app sent for this person, and no others. */
const sentBy = ({ userId, app }: (typeof Sender)["Service"]) =>
  and(eq(transfers.userId, userId), eq(transfers.sentWith, app));

/** The same for a link that was found. */
const isTheirs = (
  { transfer }: OpenedTransfer,
  { userId, app }: (typeof Sender)["Service"],
) => transfer.userId === userId && transfer.sentWith === app;

/** What the key to put files behind a link says. */
export const keyTo = (link: string) => ["upload-key", link] as const;

const Handlers = SendingRpcs.toLayer({
  open: ({ id: asked, title, files, details }) =>
    Effect.gen(function* () {
      const store = yield* SendingServer;
      const { userId, app } = yield* Sender;
      if (yield* store.isTooFast(userId)) return yield* new TooFast();
      const most = yield* Effect.orDie(store.mostFor(userId));
      const mostOfAll = yield* store.mostOfAll;
      const taken = yield* Effect.promise(() =>
        takeTransfer(store, userId, {
          id: asked,
          files: files.map(({ name, size }) => ({ filename: name, size })),
          details: { ...usualDetails, ...details, title },
          sentWith: app,
          most,
          mostOfAll,
        }),
      );
      if (taken === "full") return yield* new NoRoom();
      if (taken === "studioFull") return yield* new StudioFull();
      if (taken === "taken") return yield* new OtherFiles();
      const { id, arrived, expiresAt } = taken;
      return {
        id,
        arrived,
        expiresAt: expiresAt.getTime(),
        uploadKey: yield* Signature.sign(store.secret, keyTo(id)),
      };
    }),
  email: ({ id, addresses, language }) =>
    Effect.gen(function* () {
      const { db, site, mailer, emails } = yield* SendingServer;
      const sender = yield* Sender;
      const link = yield* Effect.promise(() => findTransfer(db, id));
      const [person] = yield* Effect.promise(() =>
        db
          .select({ name: users.name, email: users.email })
          .from(users)
          .where(eq(users.id, sender.userId)),
      );
      if (!link || !person || !isTheirs(link, sender)) {
        return yield* new LinkGone();
      }
      const from = { ...person, person: sender.subject };
      return yield* emailLink(
        db,
        { site, sender: from, link, language },
        addresses,
        emails,
      ).pipe(Effect.provide(mailer));
    }),
  revoke: ({ id }) =>
    Effect.gen(function* () {
      const store = yield* SendingServer;
      const sender = yield* Sender;
      yield* Effect.promise(() =>
        removeTransfers(store, and(sentBy(sender), eq(transfers.id, id))),
      );
    }),
});

const Access = Layer.effect(
  SendingAccess,
  Effect.map(
    SendingServer,
    (options) =>
      (answer, { headers }) =>
        Effect.gen(function* () {
          const sender = yield* senderOf(new Headers(headers), options);
          if (!sender) return yield* new NotAuthorized();
          return yield* Effect.provideService(answer, Sender, sender);
        }),
  ),
);

/**
 * One call of another app of the studio, in someone's name. The cookies of a
 * browser count for nothing here: only what Accounts signed does.
 */
export const answerSending = (
  request: Request,
  options: SendingOptions,
): Promise<Response> =>
  answerRpc(
    SendingRpcs,
    Layer.mergeAll(Handlers, Access, options.telemetry ?? Layer.empty).pipe(
      Layer.provideMerge(Layer.succeed(SendingServer, options)),
    ),
    request,
  );

const FilePath = /^\/api\/sending\/transfers\/([a-z0-9]{20})\/(\d{1,2})$/;

const Bearer = /^Bearer (\S+)$/i;

/**
 * The link that these headers may fill: any with its key, which a browser has,
 * and else those of the app that Accounts vouches for.
 */
async function fillable(
  headers: Headers,
  id: string,
  options: SendingOptions,
): Promise<OpenedTransfer | 401 | 404> {
  const { db, secret } = options;
  const [, key] = Bearer.exec(headers.get("authorization") ?? "") ?? [];
  const hasKey = await Effect.runPromise(
    Signature.isSigned(secret, keyTo(id), key),
  );
  const sender = hasKey
    ? null
    : await Effect.runPromise(senderOf(headers, options));
  if (!hasKey && !sender) return 401;
  const found = await findTransfer(db, id);
  // What was handed over stays as it was.
  if (!found || found.received?.arrivedAt) return 404;
  return !sender || isTheirs(found, sender) ? found : 404;
}

/** Puts one file in its place. It goes to the bucket as it comes in. */
async function fill(
  request: Request,
  transfer: string,
  position: number,
  options: SendingOptions,
): Promise<Response> {
  const { bucket, sized } = options;
  const found = await fillable(request.headers, transfer, options);
  if (typeof found === "number") return new Response(null, { status: found });
  const row = found.files[position];
  if (!row) return new Response(null, { status: 404 });
  const length = request.headers.get("content-length");
  if (!request.body || (length !== null && Number(length) !== row.sizeBytes)) {
    return new Response(null, { status: 422 });
  }
  try {
    const contents = await sized(request.body, row.sizeBytes);
    await bucket.put(row.objectKey, contents, {
      httpMetadata: {
        contentType: mediaTypeOf(row.filename) ?? "application/octet-stream",
      },
    });
  } catch (error) {
    // The bytes that came were too few or too many, or the bucket is away.
    // Nothing was stored either way, and the app may send the file again.
    console.error(error);
    return new Response(null, { status: 422 });
  }
  return new Response(null, { status: 204 });
}

/** One file of another app, for a transfer that it opened. */
export async function receiveFile(
  request: Request,
  options: SendingOptions,
): Promise<Response> {
  const [, transfer, position] =
    FilePath.exec(new URL(request.url).pathname) ?? [];
  const answer =
    transfer === undefined
      ? new Response(null, { status: 404 })
      : await fill(request, transfer, Number(position), options);
  answer.headers.set("cache-control", "private, no-store");
  answer.headers.set("access-control-allow-origin", "*");
  return answer;
}

/**
 * Lets the pages of the other apps put files. Which page asks says nothing
 * here, as only the key does, and no cookie goes along.
 */
export const allowPages = ({
  sendingFor,
}: Pick<AllowedPolicy, "sendingFor">): Response =>
  new Response(null, {
    status: 204,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "PUT",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-max-age": String(Duration.toSeconds(sendingFor)),
    },
  });
