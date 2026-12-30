import type { NotKept } from "@shikanime-studio/transfert-sdk/handover";
import * as Outbox from "@shikanime-studio/foundation/outbox";
import { Effect, Schema } from "effect";
import { deviceStore } from "../device-store";

/**
 * The contents of files that wait to be sent. The list of what waits holds text
 * only, so they are in a database of their own, under the id of their transfer.
 */

const Kept = Schema.Struct({
  owner: Schema.String,
  files: Schema.Array(Schema.instanceOf(Blob)),
});
const readKept = Schema.decodeUnknownEffect(Kept);

const inStore = deviceStore("transfert-waiting", "files");

export const keepFiles = (
  id: string,
  owner: string,
  files: readonly Blob[],
): Effect.Effect<void, NotKept> =>
  Effect.asVoid(
    inStore("readwrite", (store) =>
      store.put({ owner, files: [...files] }, id),
    ),
  );

/** In the order of the transfer, or null when they are not here any more. */
export const keptFiles = (id: string): Effect.Effect<readonly Blob[] | null> =>
  inStore<unknown>("readonly", (store, found) => {
    const request = store.get(id);
    request.onsuccess = () => found(request.result);
  }).pipe(
    Effect.flatMap(readKept),
    Effect.map(({ files }) => files),
    Effect.catch((cause) =>
      Effect.as(Effect.logWarning("Kept files could not be read", cause), null),
    ),
  );

/** Whether some of a transfer still has to go. */
export const areFilesKept = (id: string): Effect.Effect<boolean, NotKept> =>
  Effect.map(
    inStore<unknown>("readonly", (store, found) => {
      const request = store.getKey(id);
      request.onsuccess = () => found(request.result);
    }),
    (key) => key !== undefined,
  );

export const eraseFiles = (id: string): Effect.Effect<void> =>
  Effect.ignore(
    inStore("readwrite", (store) => store.delete(id)),
    { log: true },
  );

const isOf = Schema.is(Schema.Struct({ owner: Schema.String }));

const eraseFilesOf = (owner: string): Effect.Effect<void> =>
  Effect.ignore(
    inStore("readwrite", (store) => {
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const kept: unknown = cursor.value;
        if (isOf(kept) && kept.owner === owner) cursor.delete();
        cursor.continue();
      };
    }),
    { log: true },
  );

/** What waits of someone's, for signing out: their files go with it. */
export function changesWithFiles(
  owner: string,
): ReturnType<typeof Outbox.ownedBy> {
  const { count, forget } = Outbox.ownedBy(owner);
  return { count, forget: Effect.andThen(eraseFilesOf(owner), forget) };
}
