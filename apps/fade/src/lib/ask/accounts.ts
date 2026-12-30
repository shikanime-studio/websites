import type { FnContext } from "effect/reactivity/Atom";
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Option, Schema } from "effect";
import { family, fn, keepAlive, make, writable } from "effect/reactivity/Atom";
import { forgetAccess, keepAccess, NotKept, openAccess } from "./access-store";

/**
 * The providers that the person is signed in at, and which model is to answer.
 * This is known without a secret: what a sign-in gave is sealed apart from it,
 * and only opened to ask a provider.
 */

/** The one that the browser brings, or one at a provider. */
const Offered = Schema.Union([
  Schema.Struct({ provider: Schema.Literal("browser") }),
  Schema.Struct({
    provider: OwnKey.ProviderId,
    model: OwnKey.ModelId,
    /** As the provider calls it, which can be known without asking it again. */
    name: Schema.String,
  }),
]);
export type Choice = typeof Offered.Type;

const SignedIn = Schema.Struct({
  provider: OwnKey.ProviderId,
  /** What the access is sealed under, another one after each sign-in. */
  access: Schema.String,
});
export type Account = typeof SignedIn.Type;

const Stored = Schema.Struct({
  /** One for each provider at most. */
  accounts: Schema.Array(SignedIn),
  /** Null as long as nobody chose. */
  chosen: Schema.NullOr(Offered),
});
export type Kept = typeof Stored.Type;

const Nothing: Kept = { accounts: [], chosen: null };

/** Where the browser keeps it. */
const Place = "fade-accounts";
const read = Schema.decodeUnknownOption(Schema.fromJsonString(Stored));
const write = Schema.encodeEffect(Schema.fromJsonString(Stored));

const storage = Effect.try(() => globalThis.localStorage);

/** What cannot be read is taken as nothing. */
export const readKept: Effect.Effect<Kept> = storage.pipe(
  Effect.flatMap((store) => Effect.try(() => store.getItem(Place))),
  Effect.map((text) => Option.getOrElse(read(text), () => Nothing)),
  Effect.orElseSucceed(() => Nothing),
);

const readNow = () => Effect.runSync(readKept);

/** Signing in ends in another window, so this one looks again after that. */
const keptNowAtom = keepAlive(
  writable<Kept, Kept>(
    (get) => {
      if (typeof window !== "undefined") {
        const look = ({ key }: StorageEvent) => {
          // Without a name, all was erased.
          if (key === Place || key === null) get.setSelf(readNow());
        };
        window.addEventListener("storage", look);
        get.addFinalizer(() => window.removeEventListener("storage", look));
      }
      return readNow();
    },
    (ctx, kept) => ctx.setSelf(kept),
  ),
);

/** Where the person is signed in, and the model that was chosen. */
export const keptAtom = make((get) => get(keptNowAtom));

const accountsAtom = make((get) => get(keptAtom).accounts);

/** The account at one provider, or null. */
export const accountAtom = family((provider: OwnKey.ProviderId) =>
  make(
    (get) =>
      get(accountsAtom).find((account) => account.provider === provider) ??
      null,
  ),
);

const keep = (kept: Kept) =>
  Effect.all([storage, write(kept)]).pipe(
    Effect.flatMap(([store, text]) =>
      Effect.try(() =>
        kept.accounts.length === 0 && kept.chosen === null
          ? store.removeItem(Place)
          : store.setItem(Place, text),
      ),
    ),
    Effect.mapError(() => new NotKept()),
  );

/** What is there now without this provider, whose access is forgotten. */
const leave = Effect.fnUntraced(function* (provider: OwnKey.ProviderId) {
  const { accounts, chosen } = yield* readKept;
  yield* Effect.forEach(
    accounts.filter((one) => one.provider === provider),
    ({ access }) => forgetAccess(access),
  );
  const kept: Kept = {
    accounts: accounts.filter((one) => one.provider !== provider),
    chosen: chosen?.provider === provider ? null : chosen,
  };
  return kept;
});

/**
 * Keeps what a provider has just given. Who signs in wants it to answer, so its
 * first model is chosen.
 */
export const keepAccount = Effect.fnUntraced(function* (
  given: OwnKey.Access,
  get: FnContext,
) {
  const { provider } = given;
  const [{ id: model, name }] = OwnKey.providers[provider].models;
  const access = yield* keepAccess(given);
  const others = yield* leave(provider);
  const kept: Kept = {
    accounts: [...others.accounts, { provider, access }],
    chosen: { provider, model, name },
  };
  yield* keep(kept).pipe(Effect.tapError(() => forgetAccess(access)));
  get.set(keptNowAtom, kept);
});

/** From now on this model answers. */
export const chooseModelAtom = writable(
  () => null,
  (ctx, chosen: Choice) => {
    const kept: Kept = { ...ctx.get(keptNowAtom), chosen };
    // At worst the choice is forgotten with the page.
    Effect.runSync(Effect.ignore(keep(kept), { log: true }));
    ctx.set(keptNowAtom, kept);
  },
);

/** Forgets the access in this browser. The provider still knows of it. */
export const signOutAtom = fn(
  Effect.fnUntraced(function* (provider: OwnKey.ProviderId, get: FnContext) {
    const kept = yield* leave(provider);
    yield* Effect.ignore(keep(kept), { log: true });
    get.set(keptNowAtom, kept);
  }),
);

/** The models of a provider now, once one is signed in there. */
export const modelsAtom = family((provider: OwnKey.ProviderId) =>
  make((get) => {
    const account = get(accountAtom(provider));
    return account
      ? Effect.flatMap(openAccess(account.access), OwnKey.models)
      : Effect.never;
  }),
);
