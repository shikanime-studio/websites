import { OwnKey, SignIn } from "@shikanime-studio/harness";
import { Cause, Effect, Exit, Option, Schema } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { NotKept } from "./access-store";
import { accountAtom, keepAccount } from "./accounts";

/**
 * Signing in for a model, in a window of its own, so that the open photos stay
 * where they are. What it needs to end is kept in this browser meanwhile, apart
 * from the settings.
 */

/** The page that the provider leads back to. */
export const signedInPage = "/signed-in";

const placeOf = (provider: OwnKey.ProviderId) => `fade-key-sign-in:${provider}`;
const read = Schema.decodeUnknownOption(Schema.fromJsonString(SignIn.Begun));
const write = Schema.encodeEffect(Schema.fromJsonString(SignIn.Begun));

const storage = Effect.try(() => globalThis.localStorage);

const readBegun = (provider: OwnKey.ProviderId) =>
  storage.pipe(
    Effect.flatMap((store) =>
      Effect.try(() => store.getItem(placeOf(provider))),
    ),
    Effect.map((text) => Option.getOrNull(read(text))),
    Effect.orElseSucceed(() => null),
  );

const readAllBegun = Effect.map(
  Effect.forEach(OwnKey.ProviderId.literals, readBegun),
  (all) => all.filter((begun) => begun !== null),
);

const forgetBegun = (provider: OwnKey.ProviderId) =>
  storage.pipe(
    Effect.flatMap((store) =>
      Effect.try(() => store.removeItem(placeOf(provider))),
    ),
    Effect.ignore({ log: true }),
  );

const keepBegun = Effect.fnUntraced(
  function* (begun: SignIn.Begun) {
    const text = yield* write(begun);
    const store = yield* storage;
    yield* Effect.try(() => store.setItem(placeOf(begun.provider), text));
  },
  Effect.mapError(() => new NotKept()),
);

const isInAtom = family((provider: OwnKey.ProviderId) =>
  make((get) => get(accountAtom(provider)) !== null),
);

/**
 * Where a sign-in starts. All tabs share the one that has not ended yet, as a new
 * one would undo what may be going on in another.
 */
export const signInAddressAtom = family((provider: OwnKey.ProviderId) =>
  keepAlive(
    make((get) =>
      get(isInAtom(provider))
        ? Effect.never
        : Effect.gen(function* () {
            const page = new URL(signedInPage, globalThis.location.origin).href;
            const begun =
              (yield* readBegun(provider)) ??
              (yield* SignIn.begin(provider, page));
            yield* keepBegun(begun);
            return yield* SignIn.addressOf(begun);
          }),
    ),
  ),
);

/**
 * Opens the page of the provider in a small window, or in a tab on a phone.
 * Only a window that was opened so can close itself at the end. It is told
 * nothing of this page, which it could otherwise lead elsewhere. False when the
 * browser did not let it open.
 */
export const openSignIn = (address: string): boolean => {
  const opened = window.open("", "_blank", "popup,width=520,height=720");
  if (!opened) return false;
  opened.opener = null;
  opened.location.replace(address);
  return true;
};

/** Whether the person ended it, so that there is nothing left to read. */
const isOver = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return true;
  const failure = Option.getOrNull(Cause.findErrorOption(exit.cause));
  return (
    failure instanceof SignIn.SignInFailed && failure.reason === "calledOff"
  );
};

/**
 * The end of a sign-in, on the page that one came back to, with the provider. It
 * runs once for each time that the page is loaded, however often it is drawn. The
 * code is for one use, and gone from the address before anything that counts
 * visits reads that. The window then closes, which a browser does only for one
 * that Fade opened.
 */
export const signedInAtom = keepAlive(
  make((get) =>
    Effect.gen(function* () {
      const { search, pathname } = globalThis.location;
      const { history } = globalThis;
      yield* Effect.sync(() =>
        history.replaceState(history.state, "", pathname),
      );
      return yield* Effect.gen(function* () {
        const access = yield* SignIn.end(yield* readAllBegun, search);
        yield* keepAccount(access, get);
        for (const provider of OwnKey.ProviderId.literals) {
          if (provider === access.provider) yield* forgetBegun(provider);
        }
        return access.provider;
      }).pipe(
        Effect.onExit((exit) =>
          Effect.sync(() => {
            if (search !== "" && isOver(exit)) globalThis.close();
          }),
        ),
      );
    }),
  ),
);
