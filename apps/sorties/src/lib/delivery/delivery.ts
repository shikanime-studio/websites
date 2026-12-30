import type { SentFile } from "@shikanime-studio/sdk/transfer";
import type { Delivery } from "../types";
import type { DeliveredFile } from "./transfert";
import { transferUrl } from "@shikanime-studio/sdk/transfer";
import {
  NotAllowed,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { TRANSFERT_SITE } from "../config";
import { added, Database, standingOf } from "../database";
import { sortieBy } from "../sortie/find";
import { maySend, permissionOf } from "./rights";
import { tellOthers } from "./tell";
import { Transfert } from "./transfert";

/**
 * The files of a sortie, sent with Transfert. Transfert keeps them, in the name
 * of who sent them; here is which transfers belong to which sortie. Only the
 * people on the sortie are told the link.
 */

const permitted = Effect.fnUntraced(function* (userId: string) {
  return (
    (yield* permissionOf("transfert", userId)) ?? (yield* new NotConnected())
  );
});

/** A delivery, for who sent it. Nobody else can change it. */
const mine = Effect.fnUntraced(function* (userId: string, id: string) {
  const db = yield* Database;
  const [delivery] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sortieDeliveries)
      .where(
        and(
          eq(schema.sortieDeliveries.id, id),
          eq(schema.sortieDeliveries.sentBy, userId),
        ),
      ),
  );
  return delivery ?? (yield* new NotAllowed());
});

/** What was sent from a sortie, for someone who is on it. Newest first. */
export const listDeliveries = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const db = yield* Database;
  const sortie = yield* sortieBy(token);
  const standing = yield* Effect.promise(() => standingOf(db, sortie, userId));
  if (!standing) return yield* new NotAllowed();
  const canSend = maySend(sortie, userId);
  const permission = canSend ? yield* permissionOf("transfert", userId) : null;
  const now = yield* Clock.currentTimeMillis;
  const rows = yield* Effect.promise(() =>
    db
      .select({
        delivery: schema.sortieDeliveries,
        sender: schema.users.name,
      })
      .from(schema.sortieDeliveries)
      .innerJoin(
        schema.users,
        eq(schema.users.id, schema.sortieDeliveries.sentBy),
      )
      .where(eq(schema.sortieDeliveries.sortieId, sortie.id))
      .orderBy(desc(added(schema.sortieDeliveries))),
  );
  const [folder] = yield* Effect.promise(() =>
    db
      .select({ project: schema.sortieProjects.projectId })
      .from(schema.sortieProjects)
      .where(eq(schema.sortieProjects.sortieId, sortie.id)),
  );
  const deliveries = rows
    .filter(({ delivery }) => delivery.readyAt || delivery.sentBy === userId)
    .map(({ delivery, sender }): Delivery => ({
      id: delivery.id,
      fileCount: delivery.fileCount,
      size: delivery.sizeBytes,
      sender,
      isMine: delivery.sentBy === userId,
      isReady: delivery.readyAt !== null,
      isExpired: delivery.expiresAt.getTime() <= now,
      expiresAt: delivery.expiresAt,
      url: transferUrl(TRANSFERT_SITE, delivery.transferId),
    }));
  return {
    canSend,
    isConnected: permission !== null,
    deliveries,
    folder: folder?.project ?? null,
  };
});

/** Opens a transfer for these files, in the name of who sends them. */
export const startDelivery = Effect.fnUntraced(function* (
  userId: string,
  token: string,
  files: ReadonlyArray<(typeof SentFile)["Type"]>,
) {
  const db = yield* Database;
  const transfert = yield* Transfert;
  const sortie = yield* sortieBy(token);
  const standing = yield* Effect.promise(() => standingOf(db, sortie, userId));
  if (!standing || !maySend(sortie, userId)) return yield* new NotAllowed();
  const permission = yield* permitted(userId);
  const now = yield* Clock.currentTimeMillis;
  const opened = yield* transfert.open(permission, {
    title: sortie.title,
    files,
  });
  const [delivery] = yield* Effect.promise(() =>
    db
      .insert(schema.sortieDeliveries)
      .values({
        sortieId: sortie.id,
        transferId: opened.id,
        sentBy: userId,
        fileCount: files.length,
        sizeBytes: files.reduce((sum, { size }) => sum + size, 0),
        createdAt: new Date(now),
        expiresAt: new Date(opened.expiresAt),
      })
      .returning({ id: schema.sortieDeliveries.id }),
  );
  return delivery ?? (yield* Effect.die("The delivery was not kept."));
});

/** Sends one file of a delivery that is not finished. */
export const fillDelivery = Effect.fnUntraced(function* (
  userId: string,
  id: string,
  file: Omit<DeliveredFile, "transfer">,
) {
  const transfert = yield* Transfert;
  const { readyAt, fileCount, transferId } = yield* mine(userId, id);
  if (readyAt || file.position >= fileCount) return yield* new NotAllowed();
  const permission = yield* permitted(userId);
  yield* transfert.fill(permission, { ...file, transfer: transferId });
});

/** Shows the files to everyone on the sortie, and tells them. */
export const finishDelivery = Effect.fnUntraced(function* (
  userId: string,
  id: string,
) {
  const db = yield* Database;
  const { sortieId } = yield* mine(userId, id);
  const now = new Date(yield* Clock.currentTimeMillis);
  const finished = yield* Effect.promise(() =>
    db
      .update(schema.sortieDeliveries)
      .set({ readyAt: now })
      .where(
        and(
          eq(schema.sortieDeliveries.id, id),
          isNull(schema.sortieDeliveries.readyAt),
        ),
      )
      .returning({ id: schema.sortieDeliveries.id }),
  );
  // Asked twice, it tells them once.
  if (finished.length > 0) yield* tellOthers(sortieId, userId);
});

/** Takes the files back, for everyone. */
export const removeDelivery = Effect.fnUntraced(function* (
  userId: string,
  id: string,
) {
  const db = yield* Database;
  const transfert = yield* Transfert;
  const { transferId, expiresAt } = yield* mine(userId, id);
  const now = yield* Clock.currentTimeMillis;
  // Transfert deletes by itself what has expired.
  if (expiresAt.getTime() > now) {
    yield* transfert.revoke(yield* permitted(userId), transferId);
  }
  yield* Effect.promise(() =>
    db
      .delete(schema.sortieDeliveries)
      .where(eq(schema.sortieDeliveries.id, id)),
  );
});
