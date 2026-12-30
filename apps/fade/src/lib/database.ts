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

export function makeDatabase<const Store extends string>(
  name: string,
  stores: readonly Store[],
) {
  const open = Effect.acquireRelease(
    attempt(() => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        for (const store of stores) request.result.createObjectStore(store);
      };
      return answerOf(request);
    }),
    (database) => Effect.sync(() => database.close()),
  );

  /** What is kept can be from another Fade: look before it is used. */
  const ask = <A>(
    name: Store,
    mode: IDBTransactionMode,
    request: (store: IDBObjectStore) => IDBRequest<A>,
  ): Effect.Effect<unknown, DatabaseFailed> =>
    Effect.flatMap(open, (database) =>
      attempt(() =>
        answerOf(request(database.transaction(name, mode).objectStore(name))),
      ),
    ).pipe(Effect.scoped);

  /**
   * Reads and writes in one go, so that another tab can't come between. Nothing
   * is written when `change` gives nothing.
   */
  const change = <A>(
    name: Store,
    key: string,
    change: (before: unknown) => A | undefined,
  ) =>
    Effect.flatMap(open, (database) =>
      attempt(
        () =>
          new Promise<A | undefined>((resolve, reject) => {
            const transaction = database.transaction(name, "readwrite");
            const store = transaction.objectStore(name);
            const reading = store.get(key);
            let after: A | undefined;
            reading.onsuccess = () => {
              after = change(reading.result);
              if (after !== undefined) store.put(after, key);
            };
            transaction.oncomplete = () => resolve(after);
            transaction.onabort = () => reject(transaction.error);
          }),
      ),
    ).pipe(Effect.scoped);

  /**
   * Takes out what is there, but only if that is still what `isIt` looks for.
   * Tells whether it was.
   */
  const drop = (name: Store, key: string, isIt: (kept: unknown) => boolean) =>
    Effect.flatMap(open, (database) =>
      attempt(
        () =>
          new Promise<boolean>((resolve, reject) => {
            const transaction = database.transaction(name, "readwrite");
            const store = transaction.objectStore(name);
            const reading = store.get(key);
            let isDropped = false;
            reading.onsuccess = () => {
              isDropped = isIt(reading.result);
              if (isDropped) store.delete(key);
            };
            transaction.oncomplete = () => resolve(isDropped);
            transaction.onabort = () => reject(transaction.error);
          }),
      ),
    ).pipe(Effect.scoped);

  return { ask, change, drop };
}
