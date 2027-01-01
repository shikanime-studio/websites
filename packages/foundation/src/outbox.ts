import type { Duration } from "effect";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import { layerIndexedDb } from "@effect/platform-browser/BrowserKeyValueStore";
import { layerWindow } from "@effect/platform-browser/IndexedDb";
import { BrowserLock } from "@shikanime-studio/std/browser";
import { Clock, Effect, Layer, ManagedRuntime, Option, Schema } from "effect";
import { KeyValueStore, toSchemaStore } from "effect/persistence/KeyValueStore";
import { ChangeFailed, ChangeLost } from "./failed-change";
import { usualDelivery } from "./usual";

/** A change that someone made and the server has not taken yet. */
export interface Waiting<C, R> {
  readonly id: string;
  readonly change: C;
  /** Why the server will not have it, or null while it can still be sent. */
  readonly refusal: R | ChangeFailed | null;
}

/** The changes that wait on a device. Each belongs to who made it. */
export interface Outbox<C, R> {
  /**
   * Makes a change: now when the server can be reached, else as soon as it can.
   * It is on the device before it is sent, so closing the page never loses it.
   * Fails with what the server refused it for.
   */
  readonly perform: (
    owner: string,
    change: C,
  ) => Effect.Effect<"sent" | "waiting", R | ChangeFailed | ChangeLost>;
  /** In the order they were made. */
  readonly list: (owner: string) => Effect.Effect<readonly Waiting<C, R>[]>;
  /** Sends what waits, in order, and gives what the server took. */
  readonly send: (owner: string) => Effect.Effect<readonly C[]>;
  /** Gives up on a change. */
  readonly drop: (id: string) => Effect.Effect<void>;
  /** Lets a change that was refused be sent once more. */
  readonly again: (id: string) => Effect.Effect<void>;
}

export interface Delivery<C, E, R, RI> {
  /**
   * Sends one change. An answer can get lost, so the server may see a change
   * twice, and has to make the same of it as of one.
   */
  readonly deliver: (change: C) => Effect.Effect<unknown, E>;
  /**
   * The errors of a server that will not have the change. Any other one means
   * that it did not answer, so the change is sent again.
   */
  readonly refusal: Schema.Codec<R, RI>;
  /** Who the server would take the changes to be from. */
  readonly whoAsks: Effect.Effect<string | null, unknown>;
  /**
   * Erases what the app keeps for a change besides it, such as files. For one
   * that was sent it can be erased already when the change is sent again.
   */
  readonly release?: (change: C) => Effect.Effect<void>;
  /** How long one change may take before it counts as not answered. */
  readonly patience?: Duration.Input;
}

const entryOf = <C, I, R, RI>(
  change: Schema.Codec<C, I>,
  refusal: Schema.Codec<R, RI>,
) =>
  Schema.Struct({
    owner: Schema.String,
    change,
    refusal: Schema.NullOr(Schema.Union([ChangeFailed, refusal])),
  });

type Store = Effect.Effect<KeyValueStore>;
/** Lets one page at a time send, of all that are open. */
export type Turns = <A, E>(step: Effect.Effect<A, E>) => Effect.Effect<A, E>;

let made = 0;

/** Sorts by when it was made. */
const newId = Effect.map(Clock.currentTimeMillis, (now) => {
  made += 1;
  return [
    String(now).padStart(15, "0"),
    String(made).padStart(9, "0"),
    crypto.randomUUID(),
  ].join("-");
});

/** Every page of the app on this device, where the browser can tell. */
const oneByOne: Turns = (step) =>
  typeof navigator === "undefined" || !("locks" in navigator)
    ? step
    : BrowserLock.withLock(navigator.locks, "studio-changes")(step);

export interface Options<C, I, E, R, RI> extends Delivery<C, E, R, RI> {
  /** Where the changes wait. */
  readonly store: Store;
  /** A change is read with it later on, maybe by a newer build of the app. */
  readonly schema: Schema.Codec<C, I>;
  /** One page at a time of this app on this device, unless said otherwise. */
  readonly inTurn?: Turns;
}

/** A change as it is kept, with whose it is. */
interface Entry<C, R> extends Omit<Waiting<C, R>, "id"> {
  readonly owner: string;
}

/** The place where the changes wait, one entry for each. */
function entriesIn<C, I, R, RI>({
  store,
  schema,
  refusal,
  release = () => Effect.void,
}: Pick<
  Options<C, I, unknown, R, RI>,
  "store" | "schema" | "refusal" | "release"
>) {
  const entry = entryOf(schema, refusal);
  const entries = Effect.map(store, (kvs) => toSchemaStore(kvs, entry));
  // What can't be read is left alone. A later build may know what it is.
  const read = (id: string): Effect.Effect<Option.Option<Entry<C, R>>> =>
    Effect.flatMap(entries, (kvs) => kvs.get(id)).pipe(
      Effect.catchCause(() => Effect.succeedNone),
    );
  const write = (id: string, value: Entry<C, R>) =>
    Effect.flatMap(entries, (kvs) => kvs.set(id, value));
  const leave = (id: string, change: C) =>
    release(change).pipe(
      Effect.andThen(Effect.flatMap(store, (kvs) => kvs.remove(id))),
      Effect.ignore,
    );
  const ids = Effect.flatMap(store, (kvs) => kvs.keys).pipe(
    Effect.catchCause(() => Effect.succeed([])),
    Effect.map((found) => [...found].sort()),
  );
  const list = Effect.fnUntraced(function* (owner: string) {
    const found = yield* Effect.forEach(yield* ids, (id) =>
      Effect.map(read(id), (kept): Waiting<C, R>[] =>
        Option.isSome(kept) && kept.value.owner === owner
          ? [{ id, change: kept.value.change, refusal: kept.value.refusal }]
          : [],
      ),
    );
    return found.flat();
  });
  return { read, write, leave, list };
}

/**
 * Sends one change, and gives the refusal, or null once it was taken. Fails
 * without an answer.
 */
function attemptWith<C, E, R, RI>({
  deliver,
  refusal,
  patience = usualDelivery,
}: Pick<Delivery<C, E, R, RI>, "deliver" | "refusal" | "patience">) {
  const isRefusal = Schema.is(refusal);
  return (change: C) =>
    deliver(change).pipe(
      Effect.as(null),
      Effect.catch((error) =>
        isRefusal(error) ? Effect.succeed(error) : Effect.fail(error),
      ),
      // It would fail the same way next time, and hold up all the others.
      Effect.catchDefect((defect) =>
        Effect.as(
          Effect.logError("A change could not be sent", defect),
          new ChangeFailed(),
        ),
      ),
      Effect.timeout(patience),
    );
}

type Attempt<C, R> = (
  change: C,
) => Effect.Effect<R | ChangeFailed | null, unknown>;

/** Sends what waits of someone in order, and gives what was taken. */
const sendingWith = <C, R>(
  {
    read,
    write,
    leave,
    list,
  }: ReturnType<typeof entriesIn<C, unknown, R, unknown>>,
  attempt: Attempt<C, R>,
  whoAsks: Delivery<C, unknown, R, unknown>["whoAsks"],
) =>
  Effect.fnUntraced(function* (owner: string) {
    const taken: C[] = [];
    const sendable = (yield* list(owner)).filter(
      ({ refusal }) => refusal === null,
    );
    if (sendable.length === 0) return taken;
    const asking = yield* Effect.catch(whoAsks, () => Effect.succeed(null));
    if (asking !== owner) return taken;
    for (const { id, change } of sendable) {
      const answer = yield* Effect.option(attempt(change));
      // A later change may build on this one, so it does not go first.
      if (Option.isNone(answer)) break;
      if (answer.value === null) {
        yield* leave(id, change);
        taken.push(change);
      } else if (Option.isSome(yield* read(id))) {
        // Nobody gave it up while it was on its way.
        yield* Effect.ignore(
          write(id, { owner, change, refusal: answer.value }),
        );
      }
    }
    return taken;
  });

/** Without a place to keep it, a change is made now or not at all. */
const sendAtOnce = <C, R>(attempt: Attempt<C, R>, change: C) =>
  attempt(change).pipe(
    Effect.mapError(() => new ChangeLost()),
    Effect.flatMap((refusal) =>
      refusal === null ? Effect.succeed("sent" as const) : Effect.fail(refusal),
    ),
  );

export function make<C, I, E, R, RI>({
  whoAsks,
  inTurn = oneByOne,
  ...options
}: Options<C, I, E, R, RI>): Outbox<C, R> {
  const entries = entriesIn(options);
  const { read, write, leave, list } = entries;
  const attempt = attemptWith(options);
  const sendAll = sendingWith(entries, attempt, whoAsks);
  const send = (owner: string) => inTurn(sendAll(owner));

  const drop = Effect.fnUntraced(function* (id: string) {
    const entry = yield* read(id);
    if (Option.isSome(entry)) yield* leave(id, entry.value.change);
  });

  const perform = Effect.fnUntraced(function* (owner: string, change: C) {
    const id = yield* newId;
    const isKept = yield* write(id, { owner, change, refusal: null }).pipe(
      Effect.as(true),
      Effect.catchCause(() => Effect.succeed(false)),
    );
    if (!isKept) return yield* sendAtOnce(attempt, change);
    yield* send(owner);
    const left = yield* read(id);
    if (Option.isNone(left)) return "sent" as const;
    const { refusal } = left.value;
    if (refusal === null) return "waiting" as const;
    // Whoever made it is still there, and is told now.
    yield* drop(id);
    return yield* Effect.fail(refusal);
  });

  const again = Effect.fnUntraced(function* (id: string) {
    const entry = yield* read(id);
    if (Option.isNone(entry)) return;
    yield* Effect.ignore(write(id, { ...entry.value, refusal: null }));
  });

  return { perform, list, send, drop, again };
}

const layer = layerIndexedDb({ database: "studio-changes" }).pipe(
  Layer.provide(layerWindow),
);
const runtime = ManagedRuntime.make(layer);

/** Where the changes of this device wait. The server has none. */
export const deviceStore: Store =
  typeof indexedDB === "undefined"
    ? Effect.die("There is nothing to keep changes in.")
    : Effect.flatMap(runtime.contextEffect, (context) =>
        Effect.provideContext(KeyValueStore, context),
      );

const Owned = Schema.Struct({ owner: Schema.String });

/** What waits of someone's, whatever the changes are. For signing out. */
export function ownedBy(
  owner: string,
  store: Store = deviceStore,
): {
  readonly count: Effect.Effect<number>;
  readonly forget: Effect.Effect<void>;
} {
  const ids: Effect.Effect<string[], KeyValueStoreError> = Effect.gen(
    function* () {
      const kvs = yield* store;
      const owned = toSchemaStore(kvs, Owned);
      return yield* Effect.filter(yield* kvs.keys, (id) =>
        Effect.match(owned.get(id), {
          onFailure: () => false,
          onSuccess: (entry) =>
            Option.isSome(entry) && entry.value.owner === owner,
        }),
      );
    },
  );
  const none = Effect.succeed<string[]>([]);
  const all = Effect.catchCause(ids, () => none);
  return {
    count: Effect.map(all, (found) => found.length),
    forget: Effect.gen(function* () {
      const found = yield* all;
      if (found.length === 0) return;
      const kvs = yield* store;
      yield* Effect.forEach(found, (id) => Effect.ignore(kvs.remove(id)));
    }),
  };
}
