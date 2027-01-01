import { Effect, Schema } from "effect";

/** The browser has no room for the files, or lets Transfert keep nothing. */
export class NotKept extends Schema.TaggedError<NotKept>()("NotKept", {
  cause: Schema.Defect(),
}) {}

/**
 * A store of IndexedDB, which can keep the contents of files. It has a database
 * of its own, made on the first visit.
 */
export function deviceStore(database: string, name: string) {
  const open = Effect.acquireRelease(
    Effect.callback<IDBDatabase, NotKept>((resume) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(name);
      };
      request.onsuccess = () => resume(Effect.succeed(request.result));
      request.onerror = () =>
        resume(Effect.fail(new NotKept({ cause: request.error })));
    }),
    (opened) => Effect.sync(() => opened.close()),
  );

  /** What `ask` found, once all it did is on the disk. */
  return <A>(
    mode: IDBTransactionMode,
    ask: (store: IDBObjectStore, found: (value: A) => void) => void,
  ): Effect.Effect<A | undefined, NotKept> =>
    Effect.flatMap(open, (opened) =>
      Effect.callback<A | undefined, NotKept>((resume) => {
        const transaction = opened.transaction(name, mode);
        let answer: A | undefined;
        transaction.oncomplete = () => resume(Effect.succeed(answer));
        transaction.onabort = () =>
          resume(Effect.fail(new NotKept({ cause: transaction.error })));
        ask(transaction.objectStore(name), (value) => {
          answer = value;
        });
      }),
    ).pipe(
      Effect.scoped,
      // The browser throws when it can't even begin.
      Effect.catchDefect((cause) => Effect.fail(new NotKept({ cause }))),
    );
}
