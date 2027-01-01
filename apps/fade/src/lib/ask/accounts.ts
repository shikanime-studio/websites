import type { FnContext, WriteContext } from "effect/reactivity/Atom";
import type { MakerId } from "./makers";
import { Messages } from "@shikanime-studio/companion";
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Option, Schema } from "effect";
import { family, fn, keepAlive, make, writable } from "effect/reactivity/Atom";
import { forgetAccess, keepAccess, NotKept, openAccess } from "./access-store";
import { isAssistant, MakerSchema } from "./makers";

/**
 * The providers that the person is signed in at, and which model is to answer.
 * This is known without a secret: what a sign-in gave is sealed apart from it,
 * and only opened to ask a provider.
 */

/** That of the browser, an assistant on the computer, or one at a provider. */
const Offered = Schema.Union([
  Schema.Struct({ provider: Schema.Literal("browser") }),
  Schema.Struct({ provider: Messages.AssistantId }),
  Schema.Struct({
    provider: OwnKey.ProviderId,
    model: OwnKey.ModelId,
    /** As the provider calls it, which can be known without asking it again. */
    name: Schema.String,
    /** Whether it can be shown pictures, if the provider said so. */
    seesPictures: Schema.optionalKey(Schema.Boolean),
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
  /** Whoever may see the photos, and what they are called. */
  lookers: Schema.optionalKey(Schema.Array(MakerSchema)),
  /** Whether Fade looks for the assistants of this computer. */
  companion: Schema.optionalKey(Schema.Literals(["on", "off"])),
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

const isNothing = ({ accounts, chosen, companion = "off" }: Kept) =>
  accounts.length === 0 && chosen === null && companion === "off";

const keep = (kept: Kept) =>
  Effect.all([storage, write(kept)]).pipe(
    Effect.flatMap(([store, text]) =>
      Effect.try(() =>
        isNothing(kept) ? store.removeItem(Place) : store.setItem(Place, text),
      ),
    ),
    Effect.mapError(() => new NotKept()),
  );

/** What is there now without this provider, whose access is forgotten. */
const leave = Effect.fnUntraced(function* (provider: OwnKey.ProviderId) {
  const before = yield* readKept;
  const { accounts, chosen, lookers = [] } = before;
  yield* Effect.forEach(
    accounts.filter((one) => one.provider === provider),
    ({ access }) => forgetAccess(access),
  );
  const kept: Kept = {
    ...before,
    accounts: accounts.filter((one) => one.provider !== provider),
    chosen: chosen?.provider === provider ? null : chosen,
    lookers: lookers.filter((one) => one !== provider),
  };
  return kept;
});

/** A model in the list of a provider, as a choice. */
export const choiceOf = (
  provider: OwnKey.ProviderId,
  { id: model, name, seesPictures }: OwnKey.ModelChoice,
): Extract<Choice, { readonly model: string }> => ({
  ...{ provider, model, name },
  ...(seesPictures !== undefined && { seesPictures }),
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
  const [first] = OwnKey.providers[provider].models;
  const access = yield* keepAccess(given);
  const others = yield* leave(provider);
  const kept: Kept = {
    ...others,
    accounts: [...others.accounts, { provider, access }],
    chosen: choiceOf(provider, first),
  };
  yield* keep(kept).pipe(Effect.tapError(() => forgetAccess(access)));
  get.set(keptNowAtom, kept);
});

/** At worst it is forgotten with the page. */
const choose = <A>(ctx: WriteContext<A>, kept: Kept) => {
  Effect.runSync(Effect.ignore(keep(kept), { log: true }));
  ctx.set(keptNowAtom, kept);
};

/** From now on this model answers. */
export const chooseModelAtom = writable(
  () => null,
  (ctx, chosen: Choice) => choose(ctx, { ...ctx.get(keptNowAtom), chosen }),
);

/** Looks for the assistants of this computer, or leaves them alone again. */
export const useCompanionAtom = writable(
  () => null,
  (ctx, companion: "on" | "off") => {
    const { chosen, ...kept } = ctx.get(keptNowAtom);
    const isGone = companion === "off" && isAssistant(chosen?.provider);
    choose(ctx, { ...kept, companion, chosen: isGone ? null : chosen });
  },
);

interface Looker {
  readonly provider: MakerId;
  readonly may: "look" | "ask";
}

/** Whether whoever answers may see the photos, or have to ask first. */
export const letLookAtom = writable(
  () => null,
  (ctx, { provider, may }: Looker) => {
    const kept = ctx.get(keptNowAtom);
    const others = (kept.lookers ?? []).filter((one) => one !== provider);
    const lookers = may === "look" ? [...others, provider] : others;
    choose(ctx, { ...kept, lookers });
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
