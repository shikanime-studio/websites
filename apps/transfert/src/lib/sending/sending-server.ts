import type { Caller } from "@shikanime-studio/app/access/caller";
import type { DriveFiles } from "../drive/drive-store";
import type { SendingRules } from "../transfer-store";
import type { ProfileType } from "./person";
import {
  NoRoom,
  NotAuthorized,
  Sender,
  SendingAccess,
  SendingApi,
} from "@shikanime-studio/app/access/sending";
import { TooFast } from "@shikanime-studio/app/access/too-fast";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { and, eq, gt } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import {
  HttpRouter,
  HttpServer,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { transfers } from "../../schema";
import { ofTransfer } from "../transfer-id";
import { fileId, reserveTransfer } from "../transfer-store";
import { expiryDate } from "../transfert";
import { personOf } from "./person";

export interface SendingOptions extends DriveFiles, SendingRules {
  /** Which app asks and for whom, from the headers of a request. */
  readonly callerOf: (headers: Headers) => Promise<Caller | null>;
  /** What Accounts says of that person. */
  readonly profileOf: (caller: Caller) => Promise<ProfileType | null>;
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
async function senderOf(
  headers: Headers,
  { db, callerOf, profileOf }: SendingOptions,
): Promise<(typeof Sender)["Service"] | null> {
  const caller = await callerOf(headers);
  if (!caller) return null;
  const userId = await personOf(db, caller.subject, () => profileOf(caller));
  return userId === null ? null : { userId, app: caller.app };
}

/** The files that this app sent for this person, and no others. */
const sentBy = ({ userId, app }: (typeof Sender)["Service"]) =>
  and(eq(transfers.userId, userId), eq(transfers.sentWith, app));

const SendingHandlers = HttpApiBuilder.group(
  SendingApi,
  "sending",
  (handlers) =>
    handlers
      .handle("open", ({ payload: { title, files } }) =>
        Effect.gen(function* () {
          const store = yield* SendingServer;
          const { userId, app } = yield* Sender;
          if (yield* store.isTooFast(userId)) return yield* new TooFast();
          const most = yield* Effect.orDie(store.mostFor(userId));
          const now = new Date();
          const id = yield* Effect.promise(() =>
            reserveTransfer(
              store,
              userId,
              files.map(({ name, size }) => ({ filename: name, size })),
              { title: title || null, sentWith: app, most },
            ),
          );
          if (id === null) return yield* new NoRoom();
          return { id, expiresAt: expiryDate(now).getTime() };
        }),
      )
      .handle("revoke", ({ params: { id } }) =>
        Effect.gen(function* () {
          const { db, bucket } = yield* SendingServer;
          const sender = yield* Sender;
          yield* Effect.promise(async () => {
            const rows = await db
              .delete(transfers)
              .where(and(sentBy(sender), ofTransfer(transfers.id, id)))
              .returning({ objectKey: transfers.objectKey });
            await bucket.delete(rows.map(({ objectKey }) => objectKey));
          });
        }),
      ),
);

const Access = Layer.effect(
  SendingAccess,
  Effect.map(
    SendingServer,
    (options) => (answer) =>
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        const sender = yield* Effect.promise(() =>
          senderOf(new Headers(headers), options),
        );
        if (!sender) return yield* new NotAuthorized();
        return yield* Effect.provideService(answer, Sender, sender);
      }),
  ),
);

const Api = HttpApiBuilder.layer(SendingApi).pipe(
  Layer.provide(SendingHandlers),
  Layer.provide(Access),
  Layer.provide(HttpServer.layerServices),
);

const run = (request: Request, options: SendingOptions) =>
  Effect.gen(function* () {
    const handler = yield* HttpRouter.toHttpEffect(Api);
    return yield* Effect.provideService(
      handler,
      HttpServerRequest.HttpServerRequest,
      HttpServerRequest.fromWeb(request),
    );
  }).pipe(
    // A request that makes no sense is answered so, instead of breaking.
    Effect.catchCause((cause) =>
      Effect.map(
        HttpServerError.causeResponse(cause),
        ([response]) => response,
      ),
    ),
    Effect.map((response) => HttpServerResponse.toWeb(response)),
    Effect.scoped,
    Effect.provideService(SendingServer, options),
    Effect.provide(HttpServer.layerServices),
    Effect.runPromise,
  );

const FilePath = /^\/api\/sending\/transfers\/([a-z0-9]{20})\/(\d{1,2})$/;

/** Puts one file in its place. It goes to the bucket as it comes in. */
async function fill(
  request: Request,
  transfer: string,
  position: number,
  options: SendingOptions,
): Promise<Response> {
  const sender = await senderOf(request.headers, options);
  if (!sender) return new Response(null, { status: 401 });
  const { db, bucket, sized } = options;
  const [row] = await db
    .select()
    .from(transfers)
    .where(
      and(
        sentBy(sender),
        eq(transfers.id, fileId(transfer, position)),
        gt(transfers.expiresAt, new Date()),
      ),
    );
  if (!row) return new Response(null, { status: 404 });
  const length = request.headers.get("content-length");
  if (!request.body || (length !== null && Number(length) !== row.size)) {
    return new Response(null, { status: 422 });
  }
  try {
    const contents = await sized(request.body, row.size);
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

/**
 * One request of another app of the studio, in someone's name. The cookies of
 * a browser count for nothing here: only what Accounts signed does.
 */
export async function sendingHttp(
  request: Request,
  options: SendingOptions,
): Promise<Response> {
  const [, transfer, position] =
    FilePath.exec(new URL(request.url).pathname) ?? [];
  const answer =
    transfer !== undefined && request.method === "PUT"
      ? await fill(request, transfer, Number(position), options)
      : await run(request, options);
  answer.headers.set("cache-control", "private, no-store");
  return answer;
}
