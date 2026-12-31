import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { RpcClient } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { Meter } from "./prices";
import type { Patience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { PersonId } from "./people";
import { MeterSchema, UnitsSchema } from "./prices";
import { usualPatience } from "./usual";

/**
 * The credit that someone added, which the servers of the apps take from for
 * what is not free. An app asks before it does the work, so nobody ever owes
 * anything.
 */

/** Refuses who is not an app that may take credit. */
export class CreditAccess extends RpcMiddleware.Service<
  CreditAccess,
  { provides: CreditTaker }
>()("@shikanime-studio/accounts-sdk/CreditAccess", { error: NotAuthorized }) {}

/** The app that asks. */
export class CreditTaker extends Context.Service<
  CreditTaker,
  { readonly app: string }
>()("@shikanime-studio/accounts-sdk/CreditTaker") {}

/** Paying is not open to them. It is an experiment, for a few people. */
export class CreditClosed extends Schema.TaggedError<CreditClosed>()(
  "CreditClosed",
  {},
) {}

/** Their credit does not cover it. Nothing was taken. */
export class NotEnoughCredit extends Schema.TaggedError<NotEnoughCredit>()(
  "NotEnoughCredit",
  { leftMicros: Schema.Int, costMicros: Schema.Int },
) {}

/** What was taken under this key was given back, so it pays for nothing. */
export class CreditReturned extends Schema.TaggedError<CreditReturned>()(
  "CreditReturned",
  {},
) {}

/** Names one use, so that asking twice for it takes once. */
export const UseKey = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(200),
);

export const LeftSchema = Schema.Struct({ leftMicros: Schema.Int });
export type Left = (typeof LeftSchema)["Type"];

const TakenSchema = Schema.Struct({
  person: PersonId,
  meter: MeterSchema,
  units: UnitsSchema,
  key: UseKey,
});
export type Taken = (typeof TakenSchema)["Type"];

const ReturnedSchema = Schema.Struct({ person: PersonId, key: UseKey });
export type Returned = (typeof ReturnedSchema)["Type"];

/** Where Accounts answers the calls below. */
export const creditPath = "/rpc/credit";

export class CreditRpcs extends RpcGroup.make(
  /** What someone has left, for an app that greys what they can't pay. */
  Rpc.make("creditOf", {
    payload: { person: PersonId },
    success: LeftSchema,
    error: CreditClosed,
  }),
  Rpc.make("takeCredit", {
    payload: TakenSchema,
    success: LeftSchema,
    error: Schema.Union([CreditClosed, NotEnoughCredit, CreditReturned]),
  }),
  /** Gives back what this app took, for work that failed. */
  Rpc.make("returnCredit", { payload: ReturnedSchema, success: Schema.Void }),
).middleware(CreditAccess) {}

/** The credit of people, who are known by their id in Accounts. */
export class Credit extends Context.Service<
  Credit,
  {
    readonly of: (
      person: string,
    ) => Effect.Effect<Left, CreditClosed | AppAway>;
    /** Takes what `units` cost, before the work is done. */
    readonly take: (
      use: Taken,
    ) => Effect.Effect<
      Left,
      CreditClosed | NotEnoughCredit | CreditReturned | AppAway
    >;
    readonly giveBack: (use: Returned) => Effect.Effect<void, AppAway>;
  }
>()("@shikanime-studio/accounts-sdk/Credit") {}

export type { Meter };

type CreditClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof CreditRpcs>,
  RpcClientError
>;

const isRefusal = Schema.is(
  Schema.Union([CreditClosed, NotEnoughCredit, CreditReturned]),
);

/** Asks Accounts in the name of the app itself. */
export const layer = (
  accounts: AccountsClient,
  { call: within }: Pick<Patience, "call"> = usualPatience,
) => {
  const token = ownToken({ accounts, scope: ownScopes.credit });
  const url = `${accounts.accountsSite}${creditPath}`;

  /** Each call can be asked again, as its key makes it count once. */
  const ask = <A, E>(call: (accounts: CreditClient) => Effect.Effect<A, E>) =>
    token.get.pipe(
      Effect.flatMap((token) =>
        askApp(CreditRpcs, { url, token, within }, call),
      ),
      // The token may be one that Accounts no longer takes.
      Effect.tapError((error) =>
        isRefusal(error) ? Effect.void : token.forget,
      ),
      Effect.retry({ times: 1, while: (error) => !isRefusal(error) }),
    );
  const away = (cause: unknown) => new AppAway({ cause });

  return Layer.succeed(Credit, {
    of: Effect.fn("Credit.of")((person: string) =>
      ask((accounts) => accounts.creditOf({ person })).pipe(
        Effect.mapError((error) =>
          error instanceof CreditClosed ? error : away(error),
        ),
      ),
    ),
    take: Effect.fn("Credit.take")((use: Taken) =>
      ask((accounts) => accounts.takeCredit(use)).pipe(
        Effect.mapError((error) => (isRefusal(error) ? error : away(error))),
      ),
    ),
    giveBack: Effect.fn("Credit.giveBack")((use: Returned) =>
      ask((accounts) => accounts.returnCredit(use)).pipe(Effect.mapError(away)),
    ),
  });
};
