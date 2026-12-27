import type { SessionUser, TransferRow } from "./contract";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { HttpServerRequest } from "effect/http";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { transfers } from "../schema";
import { createAuth } from "../lib/auth";
import { TransfertApi } from "./contract";
import { createD1Database, inTransfer } from "../lib/db";
import { liveRows, reserveTransfer } from "../lib/transfer-store";
import { uploadIntentSchema } from "../lib/transfert";

type Headers = globalThis.Headers;

async function sessionUser(headers: Headers): Promise<SessionUser | null> {
  const request = new Request("http://local/", { headers });
  const db = createD1Database();
  const auth = createAuth(db);
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) {
    return null;
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
  };
}

function requireUser(headers: Headers): Promise<SessionUser> {
  return sessionUser(headers).then((user) => {
    if (!user) {
      throw new Error("Sign in to send files.");
    }
    return user;
  });
}

const toInternalServerError = () => new HttpApiError.InternalServerError();

const requestHeaders = Effect.map(
  HttpServerRequest.HttpServerRequest,
  (request) => request.headers as unknown as Headers,
);

export const TransfertHandlers = HttpApiBuilder.group(
  TransfertApi,
  "transfert",
  (handlers) =>
    handlers
      .handle("getSession", () =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.promise(() => sessionUser(headers)),
        ),
      )
      .handle("createTransfer", ({ payload }) =>
        Effect.flatMap(requestHeaders, (headers) =>
          Effect.tryPromise(async () => {
            const user = await requireUser(headers);
            const parsed = uploadIntentSchema.safeParse(payload);
            if (!parsed.success) {
              throw new Error("Invalid transfer request.");
            }
            const db = createD1Database();
            const id = await reserveTransfer(
              { db, bucket: cloudflareEnv.BUCKET },
              user.id,
              parsed.data.files,
            );
            if (id === null) {
              throw new Error(
                "Your quota is full. Wait for transfers to expire.",
              );
            }
            return { url: `/t/${id}` };
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
      )
      .handle("getTransferMeta", ({ params }) =>
        Effect.promise(async () => {
          const db = createD1Database();
          const rows = await db
            .select({
              id: transfers.id,
              filename: transfers.filename,
              size: transfers.size,
              expiresAt: transfers.expiresAt,
            })
            .from(transfers)
            .where(inTransfer(params.id))
            .orderBy(transfers.position);
          const live = rows.filter(
            (row) => row.expiresAt.getTime() >= Date.now(),
          );
          if (live.length === 0) {
            return { files: [], live: false };
          }
          return {
            live: true,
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
                downloads: transfers.downloads,
                downloadSeen: transfers.downloadSeen,
                expiresAt: transfers.expiresAt,
              })
              .from(transfers)
              .where(liveRows(user.id));
            const mapped: Array<TransferRow> = rows.map((row) => ({
              id: row.id,
              filename: row.filename,
              size: row.size,
              downloads: row.downloads,
              unseen: row.downloads - row.downloadSeen,
              expiresAt: row.expiresAt.toISOString(),
            }));
            return mapped;
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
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
        ).pipe(Effect.mapError(toInternalServerError)),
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
              await env.BUCKET.delete(row.objectKey || params.id);
            }
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
      ),
);
