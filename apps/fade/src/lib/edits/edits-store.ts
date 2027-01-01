import type { Turn } from "@shikanime-studio/vfs";
import type { Stream } from "effect";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { PhotoEdits } from "./edits";
import type { OtherWindows } from "./other-windows";
import { BrowserKeyValueStore, IndexedDb } from "@effect/platform-browser";
import { browserTurn } from "@shikanime-studio/vfs";
import { Context, Effect, Layer, Option, Schema } from "effect";
import * as KeyValueStore from "effect/persistence/KeyValueStore";
import { PhotoEditsSchema, systemStamp } from "./edits";
import { withKept } from "./edits-merge";
import { otherWindows } from "./other-windows";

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

const readEdits = Schema.decodeUnknownOption(EditsJson);
const writeEdits = Schema.encodeSync(EditsJson);

/** How a store gets on with those of the other windows. */
export interface Together {
  /** One window at a time looks at what is kept and writes it. */
  readonly inTurn: Turn;
  readonly others: OtherWindows;
}

interface Stores extends Together {
  readonly pending: KeyValueStore.KeyValueStore;
  readonly database: KeyValueStore.KeyValueStore;
}

/** Adds edits to those that a store has of the photo, damaged ones aside. */
const addTo = Effect.fnUntraced(function* (
  store: KeyValueStore.KeyValueStore,
  key: string,
  edits: PhotoEdits,
) {
  const kept = readEdits(yield* store.get(key));
  const all = Option.match(kept, {
    onNone: () => edits,
    onSome: (before) => withKept(edits, before, systemStamp),
  });
  yield* store.set(key, writeEdits(all));
});

/** Moves what was noted of a photo to the database. */
const move = Effect.fnUntraced(function* (
  { pending, database, others }: Stores,
  key: string,
) {
  const text = yield* pending.get(key);
  if (text === undefined) return;
  // Never let a damaged note replace edits that can be read.
  const noted = readEdits(text);
  if (Option.isSome(noted)) {
    yield* addTo(database, key, noted.value);
    yield* others.tell(key);
  }
  // Newer edits may have been noted in the meantime.
  if ((yield* pending.get(key)) === text) yield* pending.remove(key);
});

const settle = (stores: Stores, key: string) =>
  stores.inTurn(move(stores, key));

/** Notes edits at once, or keeps them where they last if there is no room. */
const note = (
  { pending, database, inTurn, others }: Stores,
  key: string,
  edits: PhotoEdits,
) =>
  addTo(pending, key, edits).pipe(
    // Full or blocked. Only a page that closes now loses the edit.
    Effect.tapError((error) =>
      Effect.logWarning("An edit went to the database at once", error),
    ),
    Effect.catch((_full) =>
      inTurn(
        Effect.gen(function* () {
          // An older note goes first, as it is taken out.
          const noted = readEdits(yield* pending.get(key));
          if (Option.isSome(noted)) yield* addTo(database, key, noted.value);
          yield* addTo(database, key, edits);
          yield* pending.remove(key);
          yield* others.tell(key);
        }),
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
     * Adds these to what is kept, as another window may have saved since.
     *
     * A page that is closing does not wait for a database. What is to be saved
     * is noted before the first pause of this effect, and is safe from then on.
     */
    readonly save: (
      key: string,
      edits: PhotoEdits,
    ) => Effect.Effect<void, KeyValueStoreError>;
    /** Deletes the edits of a photo, with all versions. */
    readonly remove: (key: string) => Effect.Effect<void, KeyValueStoreError>;
    /** Tells the other windows that this one has the photo open. */
    readonly greet: (key: string) => Effect.Effect<void>;
    /** The photos that another window opened or saved edits of, as it does. */
    readonly savedElsewhere: Stream.Stream<string>;
  }
>()("@shikanime-studio/fade/EditsStore") {
  /**
   * `notes` must answer at once, and need not have room for much. What is still
   * in it when a photo is opened was cut short, and is moved to `saved` then.
   */
  static readonly layerFrom = (
    saved: Layer.Layer<KeyValueStore.KeyValueStore>,
    notes: Layer.Layer<KeyValueStore.KeyValueStore>,
    { inTurn, others }: Together,
  ) =>
    Layer.effect(
      EditsStore,
      Effect.gen(function* () {
        const database = yield* open(saved);
        const pending = KeyValueStore.prefix(yield* open(notes), "fade-edits:");
        const stores: Stores = { pending, database, inTurn, others };
        return EditsStore.of({
          load: Effect.fnUntraced(function* (key) {
            yield* settle(stores, key);
            const text = yield* database.get(key);
            return readEdits(text);
          }),
          keys: Effect.map(
            // First the notes: one that is moved meanwhile is in the database.
            Effect.all([pending.keys, database.keys]),
            (all) => new Set(all.flat()),
          ),
          save: (key, edits) =>
            Effect.andThen(note(stores, key, edits), settle(stores, key)),
          greet: others.tell,
          savedElsewhere: others.told,
          remove: (key) =>
            inTurn(Effect.andThen(pending.remove(key), database.remove(key))),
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
    { inTurn: browserTurn("fade-edits"), others: otherWindows("fade-edits") },
  );
}
