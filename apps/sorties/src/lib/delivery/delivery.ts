import type { SentFile } from "@shikanime-studio/app/access/transfer";
import type { SortieRow } from "../database";
import type { Delivery } from "../types";
import type { DeliveredFile } from "./transfert";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { transferUrl } from "@shikanime-studio/app/access/transfer";
import { and, desc, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { NotAllowed, NotConnected, SortieNotFound } from "../../rpc/contract";
import * as schema from "../../schema";
import { TRANSFERT_SITE } from "../config";
import { Database, membersOf, standingOf } from "../database";
import { Transfert } from "./transfert";

/**
 * The files of a sortie, sent with Transfert. Transfert keeps them, in the name
 * of who sent them; here is which transfers belong to which sortie. Only the
 * people on the sortie are told the link.
 */

/** Everyone on an outing has photos to share. A shoot has a photographer. */
const maySend = (sortie: SortieRow, userId: string) =>
  sortie.kind === "outing" || sortie.photographerId === userId;

const sortieBy = Effect.fnUntraced(function* (token: string) {
  const db = yield* Database;
  const [sortie] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  );
  return sortie ?? (yield* new SortieNotFound());
});

const permissionOf = Effect.fnUntraced(function* (userId: string) {
  const db = yield* Database;
  const [permission] = yield* Effect.promise(() =>
    db
      .select({ id: schema.accounts.id, userId: schema.accounts.userId })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.providerId, accessProviderOf("transfert")),
          eq(schema.accounts.userId, userId),
        ),
      )
      .limit(1),
  );
  return permission ?? null;
});

const permitted = Effect.fnUntraced(function* (userId: string) {
  return (yield* permissionOf(userId)) ?? (yield* new NotConnected());
});

/** A delivery, for who sent it. Nobody else can change it. */
const mine = Effect.fnUntraced(function* (userId: string, id: number) {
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
  const permission = canSend ? yield* permissionOf(userId) : null;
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
      .orderBy(desc(schema.sortieDeliveries.id)),
  );
  const deliveries = rows
    .filter(({ delivery }) => delivery.readyAt || delivery.sentBy === userId)
    .map(({ delivery, sender }): Delivery => ({
      id: delivery.id,
      fileCount: delivery.fileCount,
      size: delivery.size,
      sender,
      isMine: delivery.sentBy === userId,
      isReady: delivery.readyAt !== null,
      isExpired: delivery.expiresAt.getTime() <= now,
      expiresAt: delivery.expiresAt,
      url: transferUrl(TRANSFERT_SITE, delivery.transferId),
    }));
  return { canSend, isConnected: permission !== null, deliveries };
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
        size: files.reduce((sum, { size }) => sum + size, 0),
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
  id: number,
  file: Omit<DeliveredFile, "transfer">,
) {
  const transfert = yield* Transfert;
  const { readyAt, fileCount, transferId } = yield* mine(userId, id);
  if (readyAt || file.position >= fileCount) return yield* new NotAllowed();
  const permission = yield* permitted(userId);
  yield* transfert.fill(permission, { ...file, transfer: transferId });
});

/**
 * Shows the files to everyone on the sortie, and tells them. As with photos,
 * the first ones after a shoot mark it ready.
 */
export const finishDelivery = Effect.fnUntraced(function* (
  userId: string,
  id: number,
) {
  const db = yield* Database;
  const { sortieId } = yield* mine(userId, id);
  const now = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(async () => {
    const finished = await db
      .update(schema.sortieDeliveries)
      .set({ readyAt: now })
      .where(
        and(
          eq(schema.sortieDeliveries.id, id),
          isNull(schema.sortieDeliveries.readyAt),
        ),
      )
      .returning({ id: schema.sortieDeliveries.id });
    // Asked twice, it tells them once.
    if (finished.length === 0) return;
    await db
      .update(schema.sorties)
      .set({ deliveryReadyAt: now, updatedAt: now })
      .where(
        and(
          eq(schema.sorties.id, sortieId),
          eq(schema.sorties.kind, "shoot"),
          eq(schema.sorties.status, "completed"),
          isNull(schema.sorties.deliveryReadyAt),
        ),
      );
    const [sortie] = await db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.id, sortieId));
    if (!sortie) return;
    const members = await membersOf(db, sortie);
    const told = members.filter((member) => member.id !== userId);
    // D1 takes 100 values in a statement, and a row has eight.
    for (let at = 0; at < told.length; at += 10) {
      await db.insert(schema.notifications).values(
        told.slice(at, at + 10).map((member) => ({
          userId: member.id,
          type: "files_ready",
          title: "Files ready",
          message: `${sortie.title}: files are ready to download`,
          relatedId: sortieId,
          relatedType: "sortie",
          createdAt: now,
        })),
      );
    }
  });
});

/** Takes the files back, for everyone. */
export const removeDelivery = Effect.fnUntraced(function* (
  userId: string,
  id: number,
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
