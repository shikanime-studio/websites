import type { StudioUser } from "@shikanime-studio/app/auth/session";
import type { TransferRow } from "./contract";
import { TooFast } from "@shikanime-studio/app/access/too-fast";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq, sql } from "drizzle-orm";
import { Effect, Option, Schema } from "effect";
import { HttpServerRequest } from "effect/http";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { identity } from "../lib/auth";
import { createD1Database, inTransfer } from "../lib/db";
import { sendingRules } from "../lib/plan-limits";
import { liveRows, takeTransfer } from "../lib/transfer-store";
import { UploadIntentSchema } from "../lib/transfert";
import { transfers } from "../schema";
import { TransferRefused, TransfertApi } from "./contract";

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

/** Whoever asks learns no more than that it failed, so the log has the rest. */
const orServerError = <A, E, R>(answer: Effect.Effect<A, E, R>) =>
  answer.pipe(
    Effect.tapError((error) => Effect.logError("Not answered:", error)),
    Effect.mapError(() => new HttpApiError.InternalServerError()),
  );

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
          orServerError,
          Effect.flatMap((answer) =>
            answer instanceof TransferRefused || answer instanceof TooFast
              ? Effect.fail(answer)
              : Effect.succeed(answer),
          ),
        ),
      )
      .handle("getTransferMeta", ({ params }) =>
        Effect.promise(async () => {
          const db = createD1Database();
          const rows = await db
            .select({
              id: transfers.id,
              filename: transfers.filename,
              size: transfers.size,
              title: transfers.title,
              expiresAt: transfers.expiresAt,
            })
            .from(transfers)
            .where(inTransfer(params.id))
            .orderBy(transfers.position);
          const live = rows.filter(
            (row) => row.expiresAt.getTime() >= Date.now(),
          );
          if (live.length === 0) {
            return { files: [], title: "", live: false };
          }
          return {
            live: true,
            title: live[0]?.title ?? "",
            files: live.map((row) => ({
              id: row.id,
              filename: row.filename,
              size: row.size,
            })),
          };
        }),
      )
      .handle("listMyTransfers", () =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const db = createD1Database();
            const rows = await db
              .select({
                id: transfers.id,
                filename: transfers.filename,
                size: transfers.size,
                title: transfers.title,
                sentWith: transfers.sentWith,
                downloads: transfers.downloads,
                downloadSeen: transfers.downloadSeen,
                expiresAt: transfers.expiresAt,
              })
              .from(transfers)
              .where(liveRows(user.id));
            const mapped: Array<TransferRow> = rows.map((row) => ({
              id: row.id,
              filename: row.filename,
              title: row.title ?? "",
              sentWith: row.sentWith,
              size: row.size,
              downloads: row.downloads,
              unseen: row.downloads - row.downloadSeen,
              expiresAt: row.expiresAt.toISOString(),
            }));
            return mapped;
          }),
        ).pipe(orServerError),
      )
      .handle("markSeen", () =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const db = createD1Database();
            await db
              .update(transfers)
              .set({ downloadSeen: sql`${transfers.downloads}` })
              .where(eq(transfers.userId, user.id));
          }),
        ).pipe(orServerError),
      )
      .handle("revokeTransfer", ({ params }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const db = createD1Database();
            const rows = await db
              .delete(transfers)
              .where(and(eq(transfers.userId, user.id), inTransfer(params.id)))
              .returning({ objectKey: transfers.objectKey });
            const env = cloudflareEnv;
            for (const row of rows) {
              await env.BUCKET.delete(row.objectKey);
            }
          }),
        ).pipe(orServerError),
      ),
);
