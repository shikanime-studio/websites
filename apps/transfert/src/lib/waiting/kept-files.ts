import * as Outbox from "@shikanime-studio/foundation/outbox";
import { Effect, Schema } from "effect";

/**
 * The contents of files that wait to be sent. The list of what waits holds text
 * only, so they are in a database of their own, under the id of their transfer.
 */

const Kept = Schema.Struct({
  owner: Schema.String,
  files: Schema.Array(Schema.instanceOf(Blob)),
});
const readKept = Schema.decodeUnknownEffect(Kept);

const storeName = "files";

/** The browser has no room for them, or lets the page keep nothing. */
export class NotKept extends Schema.TaggedError<NotKept>()("NotKept", {
  cause: Schema.Defect(),
}) {}

const database = Effect.acquireRelease(
  Effect.callback<IDBDatabase, NotKept>((resume) => {
    const request = indexedDB.open("transfert-waiting", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onsuccess = () => resume(Effect.succeed(request.result));
    request.onerror = () =>
      resume(Effect.fail(new NotKept({ cause: request.error })));
  }),
  (opened) => Effect.sync(() => opened.close()),
);

/** What `ask` found, once all it did is on the disk. */
const inStore = <A>(
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore, found: (value: A) => void) => void,
): Effect.Effect<A | undefined, NotKept> =>
  Effect.flatMap(database, (opened) =>
    Effect.callback<A | undefined, NotKept>((resume) => {
      const transaction = opened.transaction(storeName, mode);
      let answer: A | undefined;
      transaction.oncomplete = () => resume(Effect.succeed(answer));
      transaction.onabort = () =>
        resume(Effect.fail(new NotKept({ cause: transaction.error })));
      ask(transaction.objectStore(storeName), (value) => {
        answer = value;
      });
    }),
  ).pipe(
    Effect.scoped,
    // The browser throws when it can't even begin.
    Effect.catchDefect((cause) => Effect.fail(new NotKept({ cause }))),
  );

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
