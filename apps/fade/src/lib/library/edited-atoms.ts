import { Effect } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { EditsStore } from "../edits/edits-store";

const askedAtom = keepAlive(make(0));

const none: ReadonlySet<string> = new Set();

const keysAtom = keepAlive(
  make((get) => {
    get(askedAtom);
    return Effect.gen(function* () {
      const store = yield* EditsStore;
      return yield* store.keys;
    }).pipe(
      Effect.provide(EditsStore.layer),
      Effect.catch((error) =>
        Effect.as(
          Effect.logWarning("Could not tell which photos are edited:", error),
          none,
        ),
      ),
    );
  }),
);

/**
 * The photos that have edits, by their keys, as it was when someone last set
 * this. It does not change by itself, or a photo would leave a filter for those
 * without edits while it gets its first.
 */
export const editedKeysAtom = writable(
  (get) => getOrElse(get(keysAtom), () => none),
  (ctx, _: "again") => ctx.set(askedAtom, ctx.get(askedAtom) + 1),
);
