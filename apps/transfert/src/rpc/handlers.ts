import type { StudioUser } from "@shikanime-studio/app/auth/session";
import type { TransferRow } from "./contract";
import { TooFast } from "@shikanime-studio/app/access/too-fast";
import { accountsIdsOf } from "@shikanime-studio/app/news/teller";
import { Mailer } from "@shikanime-studio/email";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { Effect, Layer, Option, Schema } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { identity } from "../lib/auth";
import { SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { emailLink } from "../lib/emails/link-email";
import { mayOpen, passFor } from "../lib/links/link-pass";
import { isGuessing, sendingRules } from "../lib/plan-limits";
import {
  changeTransfer,
  fileId,
  findTransfer,
  removeTransfers,
  seeDownloads,
  sentTransfers,
  takeTransfer,
} from "../lib/transfer-store";
import { UploadIntentSchema } from "../lib/transfert";
import { accounts, transfers } from "../schema";
import {
  NoTransfer,
  TransferRefused,
  TransfertApi,
  WrongPassword,
} from "./contract";

const readIntent = Schema.decodeUnknownOption(UploadIntentSchema);

/** The headers of a request, as Effect keeps them. */
type Asked = Readonly<Record<string, string>>;

function requireUser(headers: Asked): Promise<StudioUser> {
  return identity.userOf(new Headers(Object.entries(headers))).then((user) => {
    if (!user) {
      throw new Error("Sign in to send files.");
    }
    return user;
  });
}

const toInternalServerError = () => new HttpApiError.InternalServerError();

const requestHeaders = Effect.map(
  HttpServerRequest.HttpServerRequest,
  (request): Asked => request.headers,
);

export const TransfertHandlers = HttpApiBuilder.group(
  TransfertApi,
  "transfert",
  (handlers) =>
    handlers
      .handle("createTransfer", ({ payload }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const parsed = readIntent(payload);
            if (Option.isNone(parsed)) {
              return new TransferRefused({ reason: "invalid" });
            }
            if (await Effect.runPromise(sendingRules.isTooFast(user.id)))
              return new TooFast();
            const taken = await takeTransfer(
              { db: createD1Database(), bucket: cloudflareEnv.BUCKET },
              user.id,
              {
                ...parsed.value,
                most: await Effect.runPromise(sendingRules.mostFor(user.id)),
              },
            );
            return typeof taken === "string"
              ? new TransferRefused({ reason: taken })
              : { url: `/t/${taken.id}`, arrived: taken.arrived };
          }),
        ).pipe(
          Effect.mapError(toInternalServerError),
          Effect.flatMap((answer) =>
            answer instanceof TransferRefused || answer instanceof TooFast
              ? Effect.fail(answer)
              : Effect.succeed(answer),
          ),
        ),
      )
      .handle("getTransferMeta", ({ params }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.promise(async () => {
            const found = await findTransfer(createD1Database(), params.id);
            if (!found) return { _tag: "gone" as const };
            const { transfer, files } = found;
            const isOpen = await mayOpen(
              cloudflareEnv.BETTER_AUTH_SECRET,
              transfer,
              new Headers(Object.entries(headers)),
              identity.userOf,
            );
            if (!isOpen) return { _tag: "locked" as const };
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
          if (!found) return yield* new NoTransfer();
          const pass = yield* Effect.promise(() =>
            passFor(cloudflareEnv.BETTER_AUTH_SECRET, found.transfer, password),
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
          const headers = yield* requestHeaders;
          const isThere = yield* Effect.tryPromise({
            try: async () => {
              const { id } = await requireUser(headers);
              return changeTransfer(createD1Database(), id, params.id, payload);
            },
            catch: toInternalServerError,
          });
          if (!isThere) return yield* new NoTransfer();
        }),
      )
      .handle("emailTransfer", ({ params, payload }) =>
        Effect.gen(function* () {
          const headers = yield* requestHeaders;
          const db = createD1Database();
          const user = yield* Effect.tryPromise({
            try: () => requireUser(headers),
            catch: toInternalServerError,
          });
          const link = yield* Effect.promise(() => findTransfer(db, params.id));
          if (link?.transfer.userId !== user.id) return yield* new NoTransfer();
          const [person = user.id] = yield* Effect.promise(() =>
            accountsIdsOf(db, accounts, [user.id]),
          );
          const { language, addresses } = payload;
          const { name, email } = user;
          const sender = { person, name, email };
          const { EMAIL } = cloudflareEnv;
          return yield* emailLink(
            db,
            { site: SITE, sender, link, language },
            addresses,
          ).pipe(
            Effect.provide(EMAIL ? Mailer.layerCloudflare(EMAIL) : Layer.empty),
          );
        }),
      )
      .handle("listMyTransfers", () =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const rows = await sentTransfers(createD1Database(), user.id);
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
        ).pipe(Effect.mapError(toInternalServerError)),
      )
      .handle("markSeen", () =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            await seeDownloads(createD1Database(), user.id);
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
      )
      .handle("revokeTransfer", ({ params }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            await removeTransfers(
              { db: createD1Database(), bucket: cloudflareEnv.BUCKET },
              and(eq(transfers.userId, user.id), eq(transfers.id, params.id)),
            );
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
      ),
);
