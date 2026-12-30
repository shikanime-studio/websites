import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Option, Schema } from "effect";
import { fn, keepAlive, make, writable } from "effect/reactivity/Atom";

/**
 * The key of the person to a model at a provider. It is kept in this browser and
 * nowhere else: it has a place of its own, apart from the settings, so that
 * nothing that ever sends those takes it along.
 */

const Stored = Schema.Struct({
  own: OwnKey.OwnKey,
  /** Whether it answers even where the browser has a model. */
  isFirst: Schema.Boolean,
});
export type Kept = typeof Stored.Type;

const Place = "fade-own-key";
const read = Schema.decodeUnknownOption(Schema.fromJsonString(Stored));
const write = Schema.encodeEffect(Schema.fromJsonString(Stored));

const storage = Effect.try(() => globalThis.localStorage);

/** What cannot be read is taken as no key. */
export const readKept: Effect.Effect<Option.Option<Kept>> = storage.pipe(
  Effect.flatMap((store) => Effect.try(() => store.getItem(Place))),
  Effect.map(read),
  Effect.orElseSucceed(() => Option.none()),
);

const keptNowAtom = keepAlive(
  make<Kept | null>(Option.getOrNull(Effect.runSync(readKept))),
);

/** The key that was added, or null. */
export const keptAtom = make((get) => get(keptNowAtom));

/** This browser stores nothing, so the key would be gone with the page. */
export class NotKept extends Schema.TaggedError<NotKept>()("NotKept", {}) {}

const keep = (kept: Kept) =>
  Effect.all([storage, write(kept)]).pipe(
    Effect.flatMap(([store, text]) =>
      Effect.try(() => store.setItem(Place, text)),
    ),
    Effect.mapError(() => new NotKept()),
  );

/** Adds a key once its provider has taken it. What can't be a key fails too. */
export const addKeyAtom = fn(
  Effect.fnUntraced(function* (typed: typeof OwnKey.OwnKey.Encoded, get) {
    const own = yield* Schema.decodeEffect(OwnKey.OwnKey)(typed);
    yield* OwnKey.check(own);
    const kept: Kept = { own, isFirst: false };
    yield* keep(kept);
    get.set(keptNowAtom, kept);
  }),
);

/** Another model of the same provider, or when to use it. */
export const changeKeyAtom = writable(
  () => null,
  (ctx, change: { readonly model?: string; readonly isFirst?: boolean }) => {
    const now = ctx.get(keptNowAtom);
    if (!now) return;
    const { model = now.own.model, isFirst = now.isFirst } = change;
    const kept: Kept = { own: { ...now.own, model }, isFirst };
    // It was stored before, so at worst the choice is forgotten.
    Effect.runSync(Effect.ignore(keep(kept), { log: true }));
    ctx.set(keptNowAtom, kept);
  },
);

export const removeKeyAtom = writable(
  () => null,
  (ctx, _: void) => {
    Effect.runSync(
      storage.pipe(
        Effect.flatMap((store) => Effect.try(() => store.removeItem(Place))),
        Effect.ignore({ log: true }),
      ),
    );
    ctx.set(keptNowAtom, null);
  },
);
