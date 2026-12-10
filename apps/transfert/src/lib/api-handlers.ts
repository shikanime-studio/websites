import type { SessionUser, TransferRow } from "./contract";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq, gt, like, lt, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { HttpServerRequest } from "effect/http";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";
import { transfers } from "../schema";
import { createAuth } from "./auth";
import { TransfertApi } from "./contract";
import { createD1Database } from "./db";
import {
  expiryDate,
  isImagePath,
  newTransferId,
  uploadIntentSchema,
  USER_QUOTA_BYTES,
} from "./transfert";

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

const liveRows = (userId: string) =>
  and(eq(transfers.userId, userId), gt(transfers.expiresAt, new Date()));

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
            // Expired rows would still count against the quota sum below.
            // Delete their blobs too, or the bucket grows forever.
            const expired = await db
              .delete(transfers)
              .where(lt(transfers.expiresAt, new Date()))
              .returning({ id: transfers.id, objectKey: transfers.objectKey });
            for (const row of expired) {
              await cloudflareEnv.BUCKET.delete(row.objectKey || row.id);
            }
            const [used] = await db
              .select({
                total: sql<number>`coalesce(sum(${transfers.size}), 0)`,
              })
              .from(transfers)
              .where(liveRows(user.id));
            const requested = parsed.data.files.reduce(
              (sum, file) => sum + file.size,
              0,
            );
            if ((used?.total ?? 0) + requested > USER_QUOTA_BYTES) {
              throw new Error(
                "Your quota is full. Wait for transfers to expire.",
              );
            }
            const id = newTransferId(() =>
              crypto.getRandomValues(new Uint8Array(10)),
            );
            const now = new Date();
            await db.insert(transfers).values(
              parsed.data.files.map((file, position) => ({
                id: `${id}/${String(position)}`,
                filename: file.filename,
                size: file.size,
                position,
                objectKey: `${id}/${String(position)}`,
                userId: user.id,
                createdAt: now,
                expiresAt: expiryDate(now),
              })),
            );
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
            .where(
              or(
                eq(transfers.id, params.id),
                // The link id is the batch prefix: `id` for one file,
                // `id/0`, `id/1`, ... for a batch.
                like(transfers.id, `${params.id}/%`),
              ),
            );
          const live = rows.filter(
            (row) =>
              row.expiresAt.getTime() >= Date.now() &&
              (row.id === params.id || row.id.startsWith(`${params.id}/`)),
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
              image: isImagePath(row.filename),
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
            // Batch link = prefix match: revoke kills the whole batch.
            const rows = await db
              .delete(transfers)
              .where(
                and(
                  eq(transfers.userId, user.id),
                  or(
                    eq(transfers.id, params.id),
                    like(transfers.id, `${params.id}/%`),
                  ),
                ),
              )
              .returning({ objectKey: transfers.objectKey });
            const env = cloudflareEnv;
            for (const row of rows) {
              await env.BUCKET.delete(row.objectKey || params.id);
            }
          }),
        ).pipe(Effect.mapError(toInternalServerError)),
      ),
);
