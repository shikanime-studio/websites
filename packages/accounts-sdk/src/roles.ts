import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { RpcClient } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { Role } from "./role";
import type { Patience } from "./usual";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Context, Effect, Layer } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { PersonId } from "./people";
import { RoleSchema } from "./role";
import { usualPatience } from "./usual";

/**
 * What someone is in the studio, for the server of an app that keeps some of
 * its pages for admins. It asks each time, so that a role that was taken away
 * counts at once.
 */

/** Refuses who is not an app that may ask this. */
export class RolesAccess extends RpcMiddleware.Service<RolesAccess>()(
  "@shikanime-studio/accounts-sdk/RolesAccess",
  { error: NotAuthorized },
) {}

/** Where Accounts answers the call below. */
export const rolesPath = "/rpc/roles";

export class RolesRpcs extends RpcGroup.make(
  /** Who is banned or not there is a `user`, who may do nothing special. */
  Rpc.make("roleOf", { payload: { person: PersonId }, success: RoleSchema }),
).middleware(RolesAccess) {}

/** The roles that people have, who are known by their id in Accounts. */
export class Roles extends Context.Service<
  Roles,
  {
    readonly roleOf: (person: string) => Effect.Effect<Role, AppAway>;
  }
>()("@shikanime-studio/accounts-sdk/Roles") {}

type RolesClient = RpcClient.RpcClient<
  RpcGroup.Rpcs<typeof RolesRpcs>,
  RpcClientError
>;

/** Asks Accounts in the name of the app itself. */
export const layer = (
  accounts: AccountsClient,
  { call: patience, whole }: Patience = usualPatience,
) => {
  const token = ownToken({ accounts, scope: ownScopes.roles });
  const url = `${accounts.accountsSite}${rolesPath}`;
  const ask = <A, E>(call: (accounts: RolesClient) => Effect.Effect<A, E>) =>
    token.get.pipe(
      Effect.flatMap((token) =>
        askApp(RolesRpcs, { url, token, within: patience }, call),
      ),
      // The token may be one that Accounts no longer takes.
      Effect.tapError(() => token.forget),
      Effect.retry({
        times: 1,
        while: (error) => error instanceof NotAuthorized,
      }),
      Effect.timeout(whole),
      Effect.mapError((cause) => new AppAway({ cause })),
    );

  return Layer.succeed(Roles, {
    roleOf: Effect.fn("Roles.roleOf")((person: string) =>
      ask((accounts) => accounts.roleOf({ person })),
    ),
  });
};
