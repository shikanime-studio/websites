import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { AskedApp } from "@shikanime-studio/sdk/ask";
import type { Patience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { HandleSchema } from "./handle";
import { PersonId } from "./people";
import { handlesScope } from "./scopes";
import { usualPatience } from "./usual";

/**
 * Who has which handle, for the server of an app that has pages at them. It
 * asks in its own name, as whoever opens such a page may not be signed in.
 */

/** Refuses who is not an app that may ask this. */
export class HandlesAccess extends RpcMiddleware.Service<HandlesAccess>()(
  "@shikanime-studio/accounts-sdk/HandlesAccess",
  { error: NotAuthorized },
) {}

/** Where Accounts answers the calls below. */
export const handlesPath = "/rpc/handles";

export class HandlesRpcs extends RpcGroup.make(
  /** Whose it is, or null while nobody has it. */
  Rpc.make("holderOf", {
    payload: { handle: HandleSchema },
    success: Schema.NullOr(PersonId),
  }),
  /** The handle of someone, or null while they have none. */
  Rpc.make("handleOf", {
    payload: { person: PersonId },
    success: Schema.NullOr(HandleSchema),
  }),
).middleware(HandlesAccess) {}

/** The handles that people have, who are known by their id in Accounts. */
export class Handles extends Context.Service<
  Handles,
  {
    /** Whose it is, or none while nobody has it. */
    readonly holderOf: (
      handle: string,
    ) => Effect.Effect<Option.Option<string>, AppAway>;
    /** The one of someone, or none until they choose one. */
    readonly handleOf: (
      person: string,
    ) => Effect.Effect<Option.Option<string>, AppAway>;
  }
>()("@shikanime-studio/accounts-sdk/Handles") {}

/** Asks Accounts in the name of the app itself: visitors may be strangers. */
export const layer = (
  accounts: AccountsClient,
  { call: within, whole }: Patience = usualPatience,
) => {
  const token = ownToken({ accounts, scope: handlesScope });
  const url = `${accounts.accountsSite}${handlesPath}`;

  const asking = <A, E>(
    ask: (app: AskedApp) => Effect.Effect<A | null, E>,
  ): Effect.Effect<Option.Option<A>, AppAway> =>
    token.get.pipe(
      Effect.flatMap((token) => ask({ url, token, within })),
      // The token may be one that Accounts no longer takes.
      Effect.tapError(() => token.forget),
      Effect.retry({
        times: 1,
        while: (error) => error instanceof NotAuthorized,
      }),
      Effect.timeout(whole),
      Effect.mapError((cause) => new AppAway({ cause })),
      Effect.map(Option.fromNullOr),
    );

  return Layer.succeed(Handles, {
    holderOf: Effect.fn("Handles.holderOf")((handle: string) =>
      asking((app) =>
        askApp(HandlesRpcs, app, (accounts) => accounts.holderOf({ handle })),
      ),
    ),
    handleOf: Effect.fn("Handles.handleOf")((person: string) =>
      asking((app) =>
        askApp(HandlesRpcs, app, (accounts) => accounts.handleOf({ person })),
      ),
    ),
  });
};
