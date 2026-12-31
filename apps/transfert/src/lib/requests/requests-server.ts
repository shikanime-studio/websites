import type { SignedIn } from "@shikanime-studio/sdk/session";
import type { Redacted } from "effect";
import type { RequestPolicy } from "../policy";
import type { Stores } from "../stores";
import type { SendingRules } from "../transfer-store";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Signature } from "@shikanime-studio/std";
import {
  RequestGone,
  RequestRpcs,
} from "@shikanime-studio/transfert-sdk/requests";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import { Context, Effect, Layer } from "effect";
import { receivedNews } from "../news";
import { keyTo } from "../sending/sending-server";
import { takeTransfer } from "../transfer-store";
import {
  closeRequest,
  findRequest,
  handOver,
  makeRequest,
  requestsOf,
} from "./request-store";

export interface RequestsOptions extends Stores, SendingRules, RequestPolicy {
  /** Who asks: `identity.layer` of the app. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Only this server knows it. */
  readonly secret: Redacted.Redacted;
  /** What tells the visitors apart that nobody knows, against bursts. */
  readonly address: string;
  readonly tell: (
    people: readonly string[],
    news: ReturnType<typeof receivedNews>,
  ) => void;
}

class Requests extends Context.Service<Requests, RequestsOptions>()(
  "@shikanime-studio/transfert/Requests",
) {}

const Handlers = RequestRpcs.toLayer({
  make: (asked) =>
    Effect.gen(function* () {
      const { db, isTooFast } = yield* Requests;
      const { id: userId } = yield* CurrentUser;
      if (yield* isTooFast(userId)) return yield* new TooFast();
      return {
        id: yield* Effect.promise(() => makeRequest(db, userId, asked)),
      };
    }),
  mine: () =>
    Effect.gen(function* () {
      const { db } = yield* Requests;
      const { id } = yield* CurrentUser;
      const { requests, received } = yield* Effect.promise(() =>
        requestsOf(db, id),
      );
      return {
        requests: requests.map(({ request, answerCount }) => ({
          id: request.id,
          title: request.title,
          message: request.message ?? "",
          expiresAt: request.expiresAt.getTime(),
          answerCount,
        })),
        received: received.map(
          ({ transfer, senderName, fileCount, sizeBytes }) => ({
            id: transfer.id,
            title: transfer.title ?? "",
            from: senderName,
            expiresAt: transfer.expiresAt.getTime(),
            ...{ fileCount, sizeBytes },
          }),
        ),
      };
    }),
  close: ({ id }) =>
    Effect.gen(function* () {
      const { db } = yield* Requests;
      const { id: userId } = yield* CurrentUser;
      yield* Effect.promise(() => closeRequest(db, userId, id));
    }),
  look: ({ id }) =>
    Effect.gen(function* () {
      const { db } = yield* Requests;
      const found = yield* Effect.promise(() => findRequest(db, id));
      if (!found) return yield* new RequestGone();
      const { from, request } = found;
      return {
        ...{ id, from, title: request.title },
        message: request.message ?? "",
        expiresAt: request.expiresAt.getTime(),
      };
    }),
  answer: ({ request, id, from, message, files }) =>
    Effect.gen(function* () {
      const store = yield* Requests;
      if (yield* store.isTooFast(`${request} ${store.address}`)) {
        return yield* new TooFast();
      }
      const found = yield* Effect.promise(() => findRequest(store.db, request));
      if (!found) return yield* new RequestGone();
      const { userId, title } = found.request;
      const most = yield* Effect.orDie(store.mostFor(userId));
      const mostOfAll = yield* store.mostOfAll;
      const taken = yield* Effect.promise(() =>
        takeTransfer(store, userId, {
          id,
          files: files.map(({ name, size }) => ({ filename: name, size })),
          details: {
            title,
            message,
            password: null,
            days: store.unfinishedInDays,
          },
          answers: { fileRequestId: request, senderName: from },
          most,
          mostOfAll,
        }),
      );
      if (taken === "full") return yield* new NoRoom();
      if (taken === "studioFull") return yield* new StudioFull();
      if (taken === "taken") return yield* new OtherFiles();
      return {
        id: taken.id,
        arrived: taken.arrived,
        expiresAt: taken.expiresAt.getTime(),
        uploadKey: yield* Signature.sign(store.secret, keyTo(id)),
      };
    }),
  finish: ({ id, uploadKey }) =>
    Effect.gen(function* () {
      const store = yield* Requests;
      const isTheirs = yield* Signature.isSigned(
        store.secret,
        keyTo(id),
        uploadKey,
      );
      if (!isTheirs) return yield* new LinkGone();
      const handed = yield* Effect.promise(() => handOver(store, id, store));
      if (handed === "missing") return yield* new LinkGone();
      if (handed.isNew) {
        store.tell(
          [handed.userId],
          receivedNews(id, handed.from, handed.title),
        );
      }
    }),
});

/** One call of a page of this app about requests for files. */
export const answerRequests = (
  request: Request,
  options: RequestsOptions,
): Promise<Response> =>
  answerRpc(
    RequestRpcs,
    Layer.merge(Handlers, options.identity).pipe(
      Layer.provideMerge(Layer.succeed(Requests, options)),
    ),
    request,
  );
