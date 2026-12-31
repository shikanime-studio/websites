import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { PhotoEdits } from "./edits";
import { BrowserKeyValueStore, IndexedDb } from "@effect/platform-browser";
import { Context, Effect, Layer, Option, Schema, Semaphore } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import { PhotoEditsSchema } from "./edits";

const EditsJson = Schema.fromJsonString(PhotoEditsSchema);

/** A photo is recognised by its file, since handles carry no lasting id. */
export const photoKey = ({
  name,
  size,
  lastModified,
}: Pick<File, "name" | "size" | "lastModified">): string =>
  JSON.stringify([name, size, lastModified]);

const open = (layer: Layer.Layer<KeyValueStore.KeyValueStore>) =>
  Effect.map(Layer.build(layer), Context.get(KeyValueStore.KeyValueStore));

interface Stores {
  readonly pending: KeyValueStore.KeyValueStore;
  readonly database: KeyValueStore.KeyValueStore;
  readonly oneAtATime: Semaphore.Semaphore;
}

/** Moves what was noted of a photo to the database. */
const move = Effect.fnUntraced(function* (
  { pending, database }: Stores,
  key: string,
) {
  const text = yield* pending.get(key);
  if (text === undefined) return;
  // Never let a damaged note replace edits that can be read.
  if (Option.isSome(Schema.decodeUnknownOption(EditsJson)(text))) {
    yield* database.set(key, text);
  }
  // Newer edits may have been noted in the meantime.
  if ((yield* pending.get(key)) === text) yield* pending.remove(key);
});

const settle = (stores: Stores, key: string) =>
  Semaphore.withPermit(stores.oneAtATime, move(stores, key));

/** Notes edits at once, or keeps them where they last if there is no room. */
const note = (
  { pending, database, oneAtATime }: Stores,
  key: string,
  text: string,
) =>
  pending.set(key, text).pipe(
    // Full or blocked. Only a page that closes now loses the edit.
    Effect.tapError((error) =>
      Effect.logWarning("An edit went to the database at once", error),
    ),
    Effect.catch((_full) =>
      Semaphore.withPermit(
        oneAtATime,
        Effect.andThen(pending.remove(key), database.set(key, text)),
      ),
    ),
  );

/** Where the edits of every photo are kept. */
export class EditsStore extends Context.Service<
  EditsStore,
  {
    /** The saved edits, or none when there are none that can be read. */
    readonly load: (
      key: string,
    ) => Effect.Effect<Option.Option<PhotoEdits>, KeyValueStoreError>;
    /**
     * The photos that have edits. Asking once costs less than loading those of
     * each photo of a large folder, most of which have none.
     */
    readonly keys: Effect.Effect<ReadonlySet<string>, KeyValueStoreError>;
    /**
     * A page that is closing does not wait for a database. What is to be saved
     * is noted before the first pause of this effect, and is safe from then on.
     */
    readonly save: (
      key: string,
      edits: PhotoEdits,
    ) => Effect.Effect<void, KeyValueStoreError>;
    /** Deletes the edits of a photo, with all versions. */
    readonly remove: (key: string) => Effect.Effect<void, KeyValueStoreError>;
  }
>()("@shikanime-studio/fade/EditsStore") {
  /**
   * `notes` must answer at once, and need not have room for much. What is still
   * in it when a photo is opened was cut short, and is moved to `saved` then.
   */
  static readonly layerFrom = (
    saved: Layer.Layer<KeyValueStore.KeyValueStore>,
    notes: Layer.Layer<KeyValueStore.KeyValueStore>,
  ) =>
    Layer.effect(
      EditsStore,
      Effect.gen(function* () {
        const database = yield* open(saved);
        const pending = KeyValueStore.prefix(yield* open(notes), "fade-edits:");
        const oneAtATime = yield* Semaphore.make(1);
        const stores: Stores = { pending, database, oneAtATime };
        return EditsStore.of({
          load: Effect.fnUntraced(function* (key) {
            yield* settle(stores, key);
            const text = yield* database.get(key);
            return Schema.decodeUnknownOption(EditsJson)(text);
          }),
          keys: Effect.map(
            // First the notes: one that is moved meanwhile is in the database.
            Effect.all([pending.keys, database.keys]),
            (all) => new Set(all.flat()),
          ),
          save: (key, edits) =>
            Effect.andThen(
              note(stores, key, Schema.encodeSync(EditsJson)(edits)),
              settle(stores, key),
            ),
          remove: (key) =>
            Semaphore.withPermit(
              oneAtATime,
              Effect.andThen(pending.remove(key), database.remove(key)),
            ),
        });
      }),
    );

  static readonly layer = EditsStore.layerFrom(
    BrowserKeyValueStore.layerIndexedDb({ database: "fade-edits" }).pipe(
      Layer.provide(IndexedDb.layerWindow),
      // A browser without it, or that blocks it, as in some private windows.
      Layer.catchCause((cause) =>
        Layer.unwrap(
          Effect.as(
            Effect.logWarning("Edits last until the page closes:", cause),
            KeyValueStore.layerMemory,
          ),
        ),
      ),
    ),
    BrowserKeyValueStore.layerLocalStorage,
  );
}
