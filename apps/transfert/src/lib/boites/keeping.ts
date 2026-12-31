import type { Db, OpenedTransfer, TransferFile } from "../transfer-store";
import { Boxes, keptUrl } from "@shikanime-studio/boites-sdk/boxes";
import { NotFound } from "@shikanime-studio/vfs";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { boitesKeeps } from "../../schema";
import { attempt } from "../attempt";

/**
 * Files behind a link that stay where they are, in the sender's own Boites.
 * Boites keeps them as they were when the link was made, for this app, until it
 * lets go of them.
 */

/** The name of this app in Accounts, which Boites keeps the files for. */
const Reader = "transfert";

export type Keep = Pick<typeof boitesKeeps.$inferSelect, "boxId" | "keepId">;

export const isInBoites = ({ storedIn }: Pick<TransferFile, "storedIn">) =>
  storedIn === "boites";

const findKeep = (db: Db, transfer: string) =>
  Effect.map(
    attempt(() =>
      db
        .select()
        .from(boitesKeeps)
        .where(eq(boitesKeeps.transferId, transfer))
        .limit(1),
    ),
    ([found = null]) => found,
  );

/**
 * What Boites is asked to keep for a link. It is written down before that, so
 * that whatever is kept can be let go.
 */
const noteKeep = Effect.fnUntraced(function* (db: Db, transferId: string) {
  const before = yield* findKeep(db, transferId);
  if (before) return before;
  const { box } = yield* Boxes;
  const { id: boxId } = yield* box({ box: "drive" });
  const keep = { transferId, boxId, keepId: crypto.randomUUID() };
  yield* attempt(() =>
    db.insert(boitesKeeps).values(keep).onConflictDoNothing(),
  );
  return (yield* findKeep(db, transferId)) ?? keep;
});

/**
 * Has Boites keep the files of a link that are there, asked for the sender: it
 * refuses those of anyone else. Answers their positions.
 */
export const keepBehind = Effect.fnUntraced(function* (
  db: Db,
  { transfer, files }: Pick<OpenedTransfer, "files" | "transfer">,
) {
  const asked = files.filter(isInBoites);
  const [first] = asked;
  if (!first) return [];
  const { keepId: id, boxId: box } = yield* noteKeep(db, transfer.id);
  const boites = yield* Boxes;
  const revisions = asked.map(({ objectKey }) => objectKey);
  const kept = yield* boites.keep({ box, id, revisions, reader: Reader });
  const sizes = new Map(kept.map(({ revision, size }) => [revision, size]));
  const other = asked.find(
    ({ objectKey, sizeBytes }) => sizes.get(objectKey) !== sizeBytes,
  );
  if (other) return yield* new NotFound({ id: other.objectKey });
  return asked.map(({ position }) => position);
});

/**
 * Where a browser gets files of a link that are in Boites, for some minutes.
 * Asked in the name of this app, as who opens a link can be anyone.
 */
export const addressesIn = Effect.fnUntraced(function* (
  db: Db,
  site: string,
  transfer: string,
) {
  const keep = yield* findKeep(db, transfer);
  if (!keep) return yield* new NotFound({ id: transfer });
  const { showKept } = yield* Boxes;
  const { token } = yield* showKept({ box: keep.boxId, id: keep.keepId });
  return (
    { filename, objectKey }: Pick<TransferFile, "filename" | "objectKey">,
    use: "save" | "show",
  ) => keptUrl(site, token, { revision: objectKey, name: filename, use });
});

/** What a link leaves behind once it is over. */
export const letGoOf = ({ boxId: box, keepId: id }: Keep) =>
  Effect.flatMap(Boxes, ({ letGo }) => letGo({ box, id }));
