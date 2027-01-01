import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { BetterAuthPlugin } from "better-auth";
import type { Duration } from "effect";
import {
  endedSession,
  endSession,
  sessionOf,
} from "@shikanime-studio/accounts-sdk/session-end";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
} from "better-auth/api";
import { Effect, Option, Result, Schema } from "effect";

/** Where Accounts is, and how it names this app. */
type Known = Pick<AccountsClient, "accountsSite" | "clientId">;

/** Where Accounts says that a session is over, below `/api/auth`. */
export const sessionEndedPath = "/session-ended";

const Said = Schema.toStandardSchemaV1(
  Schema.Struct({ logout_token: Schema.String }),
);

const readRow = Schema.decodeUnknownOption(
  Schema.Struct({ accountsSessionId: Schema.NullOr(Schema.String) }),
);

/** Keeps which session of Accounts a new one of this app came from. */
const rememberOrigin = (): BetterAuthPlugin["init"] => () => ({
  options: {
    databaseHooks: {
      session: {
        create: {
          // What Accounts said at this sign-in was just kept with the account.
          before: async ({ userId }, ctx) => {
            const known =
              await ctx?.context.internalAdapter.findAccounts(userId);
            const idToken = known?.find(
              ({ providerId }) => providerId === "accounts",
            )?.idToken;
            return {
              data: { accountsSessionId: idToken ? sessionOf(idToken) : null },
            };
          },
        },
      },
    },
  },
});

/** Signs out of Accounts first: when that fails, nothing has ended. */
const endEverywhere = (accounts: Known, within?: Duration.Input) =>
  createAuthMiddleware(async (ctx) => {
    const { authCookies, secret, adapter, logger } = ctx.context;
    const token = await ctx.getSignedCookie(
      authCookies.sessionToken.name,
      secret,
    );
    if (!token) return;
    const row = readRow(
      await adapter.findOne({
        model: "session",
        where: [{ field: "token", value: token }],
      }),
    );
    const origin = Option.getOrNull(row)?.accountsSessionId;
    if (!origin) return;
    const ended = await Effect.runPromise(
      Effect.result(endSession(accounts, origin, within)),
    );
    if (Result.isSuccess(ended)) return;
    logger.error("Accounts could not end a session", ended.failure);
    throw new APIError("SERVICE_UNAVAILABLE");
  });

/** Ends the sessions of this app that came from one that is over. */
const hearEnd = (accounts: Known) =>
  createAuthEndpoint(
    sessionEndedPath,
    {
      method: "POST",
      body: Said,
      metadata: {
        allowedMediaTypes: ["application/x-www-form-urlencoded"],
        noStore: true,
      },
    },
    async (ctx) => {
      const origin = await Effect.runPromise(
        endedSession(ctx.body.logout_token, accounts),
      );
      if (origin === null) throw new APIError("BAD_REQUEST");
      await ctx.context.adapter.deleteMany({
        model: "session",
        where: [{ field: "accountsSessionId", value: origin }],
      });
      return ctx.json({});
    },
  );

/**
 * One session for the whole studio: signing out of this app signs out of
 * Accounts and of every other app in this browser, and the other way around.
 */
export const oneSession = (
  accounts: Known,
  { within }: { within?: Duration.Input } = {},
) =>
  ({
    id: "one-session",
    schema: {
      session: {
        fields: {
          accountsSessionId: {
            type: "string",
            required: false,
            input: false,
            returned: false,
          },
        },
      },
    },
    init: rememberOrigin(),
    hooks: {
      before: [
        {
          matcher: ({ path }) => path === "/sign-out",
          handler: endEverywhere(accounts, within),
        },
      ],
    },
    endpoints: { sessionEnded: hearEnd(accounts) },
  }) satisfies BetterAuthPlugin;
