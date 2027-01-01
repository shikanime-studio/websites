import type {
  Client,
  EvaluationContext,
  Provider,
} from "@openfeature/server-sdk";
import type { BooleanFlags, ResolvedFlags } from "./index";
import type { LimitName, PlanName, StudioLimitName } from "./plans";
import { OpenFeature } from "@openfeature/server-sdk";
import { Effect, Record, Schema } from "effect";
import { defaultPlan, limits, Plan, studioLimits } from "./plans";

interface Asked {
  /** Who has the flags. Where nobody does, each is what it falls back to. */
  provider: Provider | undefined;
  /**
   * Who it is for: their id in Accounts, the same in every app. Never their
   * address or name, as it is sent to the provider. Null for who is not known.
   */
  person?: string | null;
}

export interface ResolveFlagsOptions<Name extends string> extends Asked {
  /** The app's registry, declared next to its fallbacks. */
  flags: BooleanFlags<Name>;
}

/** Declared fallbacks, in the shape the caller expects. */
export function fallbacks<Name extends string>(
  flags: BooleanFlags<Name>,
): ResolvedFlags<Name> {
  return Record.map(flags, ({ fallback }) => fallback);
}

let providerReady: Promise<void> | undefined;

/**
 * The first provider is kept for as long as the server runs: the first request
 * pays for its setup, and the rest reuse it.
 */
const clientOf = (provider: Provider): Effect.Effect<Client> =>
  Effect.promise(async () => {
    providerReady ??= OpenFeature.setProviderAndWait(provider).catch(() => {});
    await providerReady;
    return OpenFeature.getClient();
  });

/** What a flag says, or `fallback` when nothing can be read from it. */
const answerOf = <A>(
  provider: Provider,
  fallback: A,
  ask: (client: Client) => Promise<A>,
): Effect.Effect<A> =>
  Effect.flatMap(clientOf(provider), (client) =>
    Effect.tryPromise(() => ask(client)),
  ).pipe(Effect.orElseSucceed(() => fallback));

const isPlan = Schema.is(Plan);
/** A limit counts things, and 0 of them is a way to turn something off. */
const isAmount = Schema.is(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)));

/** The plan of someone: the flag `plan`, which can be targeted by person. */
export const planOf = ({ provider, person }: Asked): Effect.Effect<PlanName> =>
  provider && person
    ? answerOf<string>(provider, defaultPlan, (client) =>
        client.getStringValue("plan", defaultPlan, { targetingKey: person }),
      ).pipe(Effect.map((plan) => (isPlan(plan) ? plan : defaultPlan)))
    : Effect.succeed(defaultPlan);

/** What the rules of a flag can look at. */
const contextOf = (
  asked: Asked,
): Effect.Effect<EvaluationContext & { plan: PlanName }> =>
  Effect.map(planOf(asked), (plan) => ({
    plan,
    ...(asked.person && { targetingKey: asked.person }),
  }));

/** What the flag `key` says, when it is an amount, and else `usual`. */
const amountOf = (
  provider: Provider,
  key: string,
  usual: number,
  context?: EvaluationContext,
): Effect.Effect<number> =>
  answerOf<number>(provider, usual, (client) =>
    client.getNumberValue(key, usual, context),
  ).pipe(Effect.map((amount) => (isAmount(amount) ? amount : usual)));

/**
 * How much of something a person may use, by their plan. A flag with the key
 * of the limit changes it without a deployment, for a plan or for one person.
 * When nobody can answer it is what the table says.
 */
export const limitOf = Effect.fnUntraced(function* ({
  limit,
  ...asked
}: Asked & { limit: LimitName }) {
  const context = yield* contextOf(asked);
  const { key, [context.plan]: usual } = limits[limit];
  if (!asked.provider) return usual;
  return yield* amountOf(asked.provider, key, usual, context);
});

/**
 * How much of something all people together may use. A flag changes it as it
 * does the limit of a plan, but nobody is named to it.
 */
export const studioLimitOf = ({
  provider,
  limit,
}: Pick<Asked, "provider"> & {
  limit: StudioLimitName;
}): Effect.Effect<number> => {
  const { key, most } = studioLimits[limit];
  return provider ? amountOf(provider, key, most) : Effect.succeed(most);
};

/**
 * Resolve every flag once, server-side.
 *
 * A failed setup, no provider, or an evaluation error all end in the
 * declared fallbacks — a flag outage must never take a page down.
 */
export const resolveFlags = <Name extends string>({
  flags,
  ...asked
}: ResolveFlagsOptions<Name>): Effect.Effect<ResolvedFlags<Name>> => {
  const { provider } = asked;
  if (!provider) return Effect.succeed(fallbacks(flags));
  return Effect.gen(function* () {
    const context = yield* contextOf(asked);
    const answers = new Map(
      yield* Effect.forEach(
        Record.toEntries(flags),
        ([name, { key, fallback }]) =>
          answerOf(provider, fallback, (client) =>
            client.getBooleanValue(key, fallback, context),
          ).pipe(Effect.map((value) => [name, value] as const)),
        { concurrency: "unbounded" },
      ),
    );
    return Record.map(
      flags,
      ({ fallback }, name) => answers.get(name) ?? fallback,
    );
  });
};
