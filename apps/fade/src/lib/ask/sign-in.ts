import { SignIn } from "@shikanime-studio/harness";
import { Effect, Option, Schema } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { keepNew, keptAtom, NotKept } from "./own-key";

/**
 * Signing in for a model, in a tab of its own, so that the open photos stay where
 * they are. What it needs to end is kept in this browser meanwhile, apart from
 * the settings, as the key is.
 */

/** The page that the provider leads back to. */
export const signedInPage = "/signed-in";

const Place = "fade-key-sign-in";
const read = Schema.decodeUnknownOption(Schema.fromJsonString(SignIn.Begun));
const write = Schema.encodeEffect(Schema.fromJsonString(SignIn.Begun));

const storage = Effect.try(() => globalThis.localStorage);

const readBegun = storage.pipe(
  Effect.flatMap((store) => Effect.try(() => store.getItem(Place))),
  Effect.map((text) => Option.getOrNull(read(text))),
  Effect.orElseSucceed(() => null),
);

const forgetBegun = storage.pipe(
  Effect.flatMap((store) => Effect.try(() => store.removeItem(Place))),
  Effect.ignore({ log: true }),
);

const hasKeyAtom = make((get) => get(keptAtom) !== null);

const keepBegun = Effect.fnUntraced(
  function* (begun: SignIn.Begun) {
    const text = yield* write(begun);
    const store = yield* storage;
    yield* Effect.try(() => store.setItem(Place, text));
  },
  Effect.mapError(() => new NotKept()),
);

/**
 * Where a sign-in starts. All tabs share the one that has not ended yet, as a new
 * one would undo what may be going on in another.
 */
export const signInAddressAtom = keepAlive(
  make((get) =>
    get(hasKeyAtom)
      ? Effect.never
      : Effect.gen(function* () {
          const begun = (yield* readBegun) ?? (yield* SignIn.begin);
          yield* keepBegun(begun);
          return yield* SignIn.addressOf(
            begun,
            new URL(signedInPage, globalThis.location.origin).href,
          );
        }),
  ),
);

/**
 * The end of a sign-in, on the page that one came back to. It runs once for each
 * time that the page is loaded, however often it is drawn. The code is for one
 * use, and gone from the address before anything that counts visits reads that.
 */
export const signedInAtom = keepAlive(
  make(
    Effect.fnUntraced(function* (get) {
      const { search, pathname } = globalThis.location;
      const { history } = globalThis;
      yield* Effect.sync(() =>
        history.replaceState(history.state, "", pathname),
      );
      const own = yield* SignIn.end(yield* readBegun, search);
      yield* keepNew(own, get);
      yield* forgetBegun;
    }),
  ),
);
