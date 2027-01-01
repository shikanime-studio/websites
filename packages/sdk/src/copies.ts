import type { Duration, Schema } from "effect";
import { layerIndexedDb } from "@effect/platform-browser/BrowserKeyValueStore";
import { layerWindow } from "@effect/platform-browser/IndexedDb";
import { Effect, Layer, ManagedRuntime, Option, Stream } from "effect";
import { KeyValueStore, toSchemaStore } from "effect/persistence/KeyValueStore";
import { RpcClientError } from "effect/rpc/RpcClientError";
import { usualWait } from "./usual";

/** What an app last read of one thing, on the device. */
export interface Copy<A> {
  /** Nothing when there is no copy, or none that still has its shape. */
  readonly read: Effect.Effect<Option.Option<A>>;
  readonly write: (value: A) => Effect.Effect<void>;
  readonly forget: Effect.Effect<void>;
}

export interface Copies {
  /** `key` says what it is, with all that the answer depends on. */
  readonly of: <A, I>(
    key: readonly string[],
    schema: Schema.Codec<A, I>,
  ) => Copy<A>;
  readonly forgetAll: Effect.Effect<void>;
}

/**
 * Copies in `store`. A store that fails is one without copies: an app works
 * without them, only not without a connection.
 */
export function make(store: Effect.Effect<KeyValueStore>): Copies {
  const quietly = <A>(step: Effect.Effect<A, unknown>, otherwise: A) =>
    Effect.catchCause(step, () => Effect.succeed(otherwise));
  return {
    of: (key, schema) => {
      const name = JSON.stringify(key);
      const place = Effect.map(store, (kvs) => toSchemaStore(kvs, schema));
      return {
        read: quietly(
          Effect.flatMap(place, (kvs) => kvs.get(name)),
          Option.none(),
        ),
        write: (value) =>
          quietly(
            Effect.flatMap(place, (kvs) => kvs.set(name, value)),
            undefined,
          ),
        forget: quietly(
          Effect.flatMap(store, (kvs) => kvs.remove(name)),
          undefined,
        ),
      };
    },
    forgetAll: quietly(
      Effect.flatMap(store, (kvs) => kvs.clear),
      undefined,
    ),
  };
}

const layer = layerIndexedDb({ database: "studio-kept" }).pipe(
  Layer.provide(layerWindow),
);
const runtime = ManagedRuntime.make(layer);

/**
 * The copies of this app on this device. The server answers many people, so it
 * keeps none.
 */
export const device: Copies = make(
  typeof indexedDB === "undefined"
    ? Effect.die("There is nothing to keep copies in.")
    : Effect.flatMap(runtime.contextEffect, (context) =>
        Effect.provideContext(KeyValueStore, context),
      ),
);

/** The server did not answer, as opposed to what it answered. */
export const isAway = (error: unknown): boolean =>
  error instanceof RpcClientError;

interface Asking<A, E, R> {
  readonly copy: Copy<A>;
  readonly ask: Effect.Effect<A, E, R>;
  readonly away?: (error: E) => boolean;
}

/** Keeps an answer, and drops the copy when the server refuses. */
const answered = <A, E, R>({ copy, ask, away = isAway }: Asking<A, E, R>) =>
  ask.pipe(
    Effect.tap(copy.write),
    // Who may no longer see something does not keep a copy of it either.
    Effect.tapError((error) => (away(error) ? Effect.void : copy.forget)),
  );

/**
 * What the device has, at once, and then what the server says. The answer of a
 * server always wins, also when it refuses. Without an answer the copy stays.
 */
export const deviceFirst = <A, E, R>(
  asking: Asking<A, E, R>,
): Stream.Stream<A, E, R> => {
  const { copy, away = isAway } = asking;
  return Stream.unwrap(
    Effect.map(
      copy.read,
      Option.match({
        onNone: () => Stream.fromEffect(answered(asking)),
        onSome: (kept) =>
          Stream.concat(
            Stream.succeed(kept),
            Stream.catchIf(
              Stream.fromEffect(answered(asking)),
              away,
              () => Stream.empty,
            ),
          ),
      }),
    ),
  );
};

/**
 * What the server says, or what the device has when no answer comes. For a
 * loader, which can give its page only one thing. With a copy to show, it waits
 * no longer than `patience`.
 */
export const deviceLast = <A, E, R>(
  asking: Asking<A, E, R> & { readonly patience?: Duration.Input },
): Effect.Effect<A, E, R> => {
  const { copy, away = isAway, patience = usualWait } = asking;
  return Effect.flatMap(
    copy.read,
    Option.match({
      onNone: () => answered(asking),
      onSome: (kept) =>
        answered(asking).pipe(
          Effect.catchIf(away, () => Effect.succeed(kept)),
          Effect.timeoutOrElse({
            duration: patience,
            orElse: () => Effect.succeed(kept),
          }),
        ),
    }),
  );
};
