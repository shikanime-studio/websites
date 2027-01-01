import type { BetterAuthPlugin } from "better-auth";
import { AccountsSession } from "@shikanime-studio/accounts-sdk/session-end";
import { createAuthEndpoint } from "better-auth/api";
import { Option, Schema } from "effect";

const readToken = Schema.decodeUnknownOption(
  Schema.Struct({ token: Schema.String }),
);

/**
 * Ends a session by its id, for an app that was told it. Better Auth then tells
 * every app that has one of it. Not open to the network: `src/rpc` calls it.
 */
export const sessionEndPlugin = () =>
  ({
    id: "session-end",
    endpoints: {
      endSession: createAuthEndpoint.serverOnly(
        {
          method: "POST",
          body: Schema.toStandardSchemaV1(
            Schema.Struct({ session: AccountsSession }),
          ),
        },
        async ({ body, context, json }) => {
          const row = await context.adapter.findOne({
            model: "session",
            where: [{ field: "id", value: body.session }],
          });
          const found = Option.getOrNull(readToken(row));
          if (found) await context.internalAdapter.deleteSession(found.token);
          return json({ status: found ? "ended" : "over" });
        },
      ),
    },
  }) satisfies BetterAuthPlugin;
