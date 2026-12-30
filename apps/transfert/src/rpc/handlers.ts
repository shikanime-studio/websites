import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import { Mailer } from "@shikanime-studio/email";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import {
  TransferRefused,
  TransfertApi,
  WrongPassword,
} from "@shikanime-studio/transfert-sdk/contract";
import { LinkGone } from "@shikanime-studio/transfert-sdk/sending";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { Effect, Option, Schema } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { identity } from "../lib/auth";
import { SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { emailLink } from "../lib/emails/link-email";
import { mayOpen, passFor } from "../lib/links/link-pass";
import { isGuessing, sendingRules } from "../lib/plan-limits";
import { removeTransfers } from "../lib/remove-transfers";
import { authSecret } from "../lib/secrets";
import {
  changeTransfer,
  fileId,
  findTransfer,
  seeDownloads,
  sentTransfers,
  takeTransfer,
} from "../lib/transfer-store";
import { UploadIntentSchema } from "../lib/transfert";
import { accounts, transfers } from "../schema";

const readIntent = Schema.decodeUnknownOption(UploadIntentSchema);

/** The headers of a request, as Effect keeps them. */
type Asked = Readonly<Record<string, string>>;

const requestHeaders = Effect.map(
  HttpServerRequest.HttpServerRequest,
  (request): Asked => request.headers,
);

const asker = Effect.gen(function* () {
  const headers = new Headers(Object.entries(yield* requestHeaders));
  const user = yield* Effect.promise(() => identity.userOf(headers));
  return user ?? (yield* new NotSignedIn());
});

export const TransfertHandlers = HttpApiBuilder.group(
  TransfertApi,
  "transfert",
  (handlers) =>
    handlers
      .handle("createTransfer", ({ payload }) =>
        Effect.gen(function* () {
          const user = yield* asker;
          const parsed = readIntent(payload);
          if (Option.isNone(parsed)) {
            return yield* new TransferRefused({ reason: "invalid" });
          }
          if (yield* Effect.orDie(sendingRules.isTooFast(user.id))) {
            return yield* new TooFast();
          }
          const most = yield* Effect.orDie(sendingRules.mostFor(user.id));
          const mostOfAll = yield* sendingRules.mostOfAll;
          const taken = yield* Effect.promise(() =>
            takeTransfer(
              { db: createD1Database(), bucket: cloudflareEnv.BUCKET },
              user.id,
              { ...parsed.value, most, mostOfAll },
            ),
          );
          return typeof taken === "string"
            ? yield* new TransferRefused({ reason: taken })
            : { url: `/t/${taken.id}`, arrived: taken.arrived };
        }),
      )
      .handle("getTransferMeta", ({ params }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.promise(async () => {
            const found = await findTransfer(createD1Database(), params.id);
            if (!found) return { _tag: "gone" as const };
            const { files, received } = found;
            const isReceived = received !== null;
            const transfer = { ...found.transfer, isReceived };
            const isOpen = await mayOpen(
              Effect.runSync(authSecret),
              transfer,
              new Headers(Object.entries(headers)),
              identity.userOf,
            );
            if (!isOpen) {
              return { _tag: isReceived ? "private" : "locked" } as const;
            }
            return {
              _tag: "open" as const,
              title: transfer.title ?? "",
              message: transfer.message ?? "",
              expiresAt: transfer.expiresAt.toISOString(),
              files: files.map(({ position, filename, sizeBytes }) => ({
                id: fileId(transfer.id, position),
                filename,
                size: sizeBytes,
              })),
            };
          }),
        ),
      )
      .handle("unlockTransfer", ({ params: { id }, payload: { password } }) =>
        Effect.gen(function* () {
          const headers = yield* requestHeaders;
          if (yield* isGuessing(id, headers["cf-connecting-ip"])) {
            return yield* new TooFast();
          }
          const found = yield* Effect.promise(() =>
            findTransfer(createD1Database(), id),
          );
          if (!found) return yield* new LinkGone();
          const link = {
            ...found.transfer,
            isReceived: found.received !== null,
          };
          const pass = yield* Effect.promise(() =>
            passFor(Effect.runSync(authSecret), link, password),
          );
          const answer = HttpServerResponse.empty({ status: 204 });
          if (!pass) {
            // Without a password there is nothing to be wrong about.
            return found.transfer.passwordHash === null
              ? answer
              : yield* new WrongPassword();
          }
          return HttpServerResponse.setCookieUnsafe(
            answer,
            pass.name,
            pass.value,
            {
              path: "/api",
              expires: found.transfer.expiresAt,
              httpOnly: true,
              sameSite: "lax",
              secure: SITE.startsWith("https:"),
            },
          );
        }),
      )
      .handle("changeTransfer", ({ params, payload }) =>
        Effect.gen(function* () {
          const { id } = yield* asker;
          const isThere = yield* Effect.promise(() =>
            changeTransfer(createD1Database(), id, params.id, payload),
          );
          if (!isThere) return yield* new LinkGone();
        }),
      )
      .handle("emailTransfer", ({ params, payload }) =>
        Effect.gen(function* () {
          const db = createD1Database();
          const user = yield* asker;
          const link = yield* Effect.promise(() => findTransfer(db, params.id));
          // What came by a request opens for nobody else.
          if (link?.transfer.userId !== user.id || link.received) {
            return yield* new LinkGone();
          }
          const [person = user.id] = yield* Effect.promise(() =>
            accountsIdsOf(db, accounts, [user.id]),
          );
          const { language, addresses } = payload;
          const { name, email } = user;
          const sender = { person, name, email };
          return yield* emailLink(
            db,
            { site: SITE, sender, link, language },
            addresses,
          ).pipe(Effect.provide(Mailer.layerCloudflare(cloudflareEnv.EMAIL)));
        }),
      )
      .handle("listMyTransfers", () =>
        Effect.gen(function* () {
          const user = yield* asker;
          const rows = yield* Effect.promise(() =>
            sentTransfers(createD1Database(), user.id),
          );
          return rows.map(
            ({
              transfer,
              filename,
              fileCount,
              sizeBytes,
              recipients,
            }): TransferRow => ({
              id: transfer.id,
              filename,
              fileCount,
              title: transfer.title ?? "",
              message: transfer.message ?? "",
              access: transfer.passwordHash === null ? "link" : "password",
              sentWith: transfer.sentWith,
              size: sizeBytes,
              downloads: transfer.downloadCount,
              unseen: transfer.downloadCount - transfer.downloadSeenCount,
              expiresAt: transfer.expiresAt.toISOString(),
              recipients: recipients.map(({ email, outcome }) => ({
                email,
                outcome,
              })),
            }),
          );
        }),
      )
      .handle("markSeen", () =>
        Effect.gen(function* () {
          const user = yield* asker;
          yield* Effect.promise(() =>
            seeDownloads(createD1Database(), user.id),
          );
        }),
      )
      .handle("revokeTransfer", ({ params }) =>
        Effect.gen(function* () {
          const user = yield* asker;
          yield* Effect.promise(() =>
            removeTransfers(
              { db: createD1Database(), bucket: cloudflareEnv.BUCKET },
              and(eq(transfers.userId, user.id), eq(transfers.id, params.id)),
            ),
          );
        }),
      ),
);
