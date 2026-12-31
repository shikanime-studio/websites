import { Effect, Schema } from "effect";

/**
 * What only IndexedDB can keep: handles of folders, and pictures. A database
 * has stores without a shape of their own, which are made on the first visit.
 */

export class DatabaseFailed extends Schema.TaggedError<DatabaseFailed>()(
  "DatabaseFailed",
  { cause: Schema.Defect() },
) {}

const answerOf = <A>(request: IDBRequest<A>): Promise<A> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new DatabaseFailed({ cause }),
  });

const openDatabase = (name: string, stores: readonly string[]) =>
  Effect.acquireRelease(
    attempt(() => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        for (const store of stores) request.result.createObjectStore(store);
      };
      return answerOf(request);
    }),
    (database) => Effect.sync(() => database.close()),
  );

/**
 * Looks at what is kept and writes in one go, so that another tab can't come
 * between. Answers with what `write` made of it, once that is kept.
 */
const readAndWrite = <A>(
  database: IDBDatabase,
  name: string,
  key: string,
  write: (store: IDBObjectStore, before: unknown) => A,
) =>
  attempt(
    () =>
      new Promise<A>((resolve, reject) => {
        const transaction = database.transaction(name, "readwrite");
        const store = transaction.objectStore(name);
        const reading = store.get(key);
        reading.onsuccess = () => {
          const after = write(store, reading.result);
          transaction.oncomplete = () => resolve(after);
        };
        transaction.onabort = () => reject(transaction.error);
      }),
  );

export function makeDatabase<const Store extends string>(
  name: string,
  stores: readonly Store[],
) {
  const open = openDatabase(name, stores);
  return {
    /** What is kept can be from another Fade: look before it is used. */
    ask: <A>(
      name: Store,
      mode: IDBTransactionMode,
      request: (store: IDBObjectStore) => IDBRequest<A>,
    ): Effect.Effect<unknown, DatabaseFailed> =>
      Effect.flatMap(open, (database) =>
        attempt(() =>
          answerOf(request(database.transaction(name, mode).objectStore(name))),
        ),
      ).pipe(Effect.scoped),

    /** Nothing is written when `change` gives nothing. */
    change: <A>(
      name: Store,
      key: string,
      change: (before: unknown) => A | undefined,
    ) =>
      Effect.flatMap(open, (database) =>
        readAndWrite(database, name, key, (store, before) => {
          const after = change(before);
          if (after !== undefined) store.put(after, key);
          return after;
        }),
      ).pipe(Effect.scoped),

    /**
     * Takes out what is there, but only if that is still what `isIt` looks for.
     * Tells whether it was.
     */
    drop: (name: Store, key: string, isIt: (kept: unknown) => boolean) =>
      Effect.flatMap(open, (database) =>
        readAndWrite(database, name, key, (store, kept) => {
          const isDropped = isIt(kept);
          if (isDropped) store.delete(key);
          return isDropped;
        }),
      ).pipe(Effect.scoped),
  };
}
