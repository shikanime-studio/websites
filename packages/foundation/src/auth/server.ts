import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { AccountsClient } from "@shikanime-studio/sdk/accounts-client";
import type { Access } from "@shikanime-studio/sdk/scopes";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { Settings } from "@shikanime-studio/std";
import type { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import type { BetterAuthPlugin } from "better-auth";
import type { DB } from "better-auth/adapters/drizzle";
import { AsyncLocalStorage } from "node:async_hooks";
import { i18n } from "@better-auth/i18n";
import { en, fr, ja } from "@better-auth/i18n/locales";
import { languageCookieName } from "@shikanime-studio/design/i18n/cookie";
import {
  accessProviderOf,
  accessScopes,
  isAccess,
  signInScopes,
} from "@shikanime-studio/sdk/scopes";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
  studioUserOf,
  Visited,
  Visitor,
} from "@shikanime-studio/sdk/session";
import {
  capacityAnswer,
  capacityIn,
} from "@shikanime-studio/std/out-of-capacity";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { isAPIError } from "better-auth/api";
import { genericOAuth } from "better-auth/plugins";
import { Effect, Layer, Redacted } from "effect";
import { signInFailedPage } from "../failure-code";
import { ipAddress } from "../limits/address";
import { cookiePrefixOf } from "./cookie-prefix";
import { oneSession, sessionEndedPath } from "./one-session";

/**
 * Says why something was refused in the language chosen in any app of the
 * studio, else the one that the browser asks for, as the pages do.
 */
export const authWords = () =>
  i18n({
    translations: { en, fr, ja } satisfies Record<Language, unknown>,
    detection: ["cookie", "header"],
    localeCookie: languageCookieName,
  });

/** Better Auth takes a secret only as plain text, and at once. */
export const revealed = (secret: Settings.Secret): string =>
  Redacted.value(Effect.runSync(secret));

const usedBy = ({ uses = {} }: AccountsClient) =>
  Object.entries(uses).filter(
    (used): used is [Access, string] => used[1] !== undefined,
  );

/**
 * Lets someone allow this app to use another one in their name. The tokens it
 * gives work in that app only, and only for what its scope says.
 */
const accessTo = (
  { accountsSite, clientId, clientSecret }: AccountsClient,
  [access, site]: [Access, string],
) => ({
  providerId: accessProviderOf(access),
  // Written out, as finding them would add a request to each page.
  authorizationUrl: `${accountsSite}/api/auth/oauth2/authorize`,
  tokenUrl: `${accountsSite}/api/auth/oauth2/token`,
  userInfoUrl: `${accountsSite}/api/auth/oauth2/userinfo`,
  clientId,
  clientSecret: revealed(clientSecret),
  scopes: [...signInScopes, accessScopes[access]],
  pkce: true,
  authorizationUrlParams: { resource: site },
  tokenUrlParams: { resource: site },
  refreshTokenParams: { resource: site },
  // Without discovery, only the plugin's own name for it would be looked at.
  accountSubject: ({ profile }: { profile: { sub?: unknown } }) =>
    typeof profile.sub === "string" ? profile.sub : "",
  // It is linked to who is signed in, and lets nobody in by itself.
  disableSignUp: true,
  disableProviderLogout: true,
});

/** Lets people into an app with their account of the Accounts Center. */
function accountsSignIn(client: AccountsClient) {
  const { accountsSite, clientId, clientSecret } = client;
  return genericOAuth({
    config: [
      ...usedBy(client).map((used) => accessTo(client, used)),
      {
        providerId: "accounts",
        discoveryUrl: `${accountsSite}/api/auth/.well-known/openid-configuration`,
        clientId,
        clientSecret: revealed(clientSecret),
        scopes: ["openid", "profile", "email"],
        pkce: true,
        // `oneSession` ends the one of Accounts, without leaving the app.
        disableProviderLogout: true,
      },
    ],
  });
}

/**
 * Signing in through the Accounts Center reuses the row of the same email, so
 * that what someone made stays theirs.
 */
export const accountsLinking = {
  enabled: true,
  trustedProviders: [
    "accounts",
    ...Object.keys(accessScopes).filter(isAccess).map(accessProviderOf),
  ],
};

/**
 * Browser tests need real people without Google or the Accounts Center. In
 * development only: it is left out of every build.
 */
const testSignIn = import.meta.env.DEV
  ? { emailAndPassword: { enabled: true } }
  : {};

/**
 * How often one address may ask for each path below `/api/auth`. Better Auth
 * has stricter rules of its own for `/sign-in` and the like: 3 in 10 seconds.
 */
export const signInLimits = {
  // It would look at NODE_ENV, which a Worker does not have, and stay off.
  enabled: import.meta.env.PROD,
  window: 60,
  max: 100,
  storage: "database" as const,
  customRules: {
    // Every page asks, and it is no way to guess anything.
    "/get-session": false as const,
    // The same for everyone, and asked for by the servers of all apps.
    "/jwks": false as const,
    "/.well-known/*": false as const,
    // A sign-in too, though its path does not say so.
    "/one-tap/callback": { window: 10, max: 3 },
    // The servers of the apps ask, each for everyone who uses it, and have to
    // show a secret or a token.
    "/oauth2/token": { window: 60, max: 600 },
    "/oauth2/userinfo": { window: 60, max: 600 },
    // Accounts tells of everyone who signs out, and signs what it says.
    [sessionEndedPath]: { window: 60, max: 600 },
  },
};

/** Better Auth says when to try again in a header that only it knows. */
function withRetryAfter(answer: Response): Response {
  const seconds = answer.headers.get("x-retry-after");
  if (answer.status !== 429 || seconds === null) return answer;
  const headers = new Headers(answer.headers);
  headers.set("retry-after", seconds);
  return new Response(answer.body, { status: 429, headers });
}

/** What one request to Better Auth met, which its answer does not say. */
const meeting = new AsyncLocalStorage<{ met: OutOfCapacity | null }>();

/** What Better Auth logs by itself without this, and what is noted here. */
function noteFailure(
  error: unknown,
  { logger }: { logger: { error: (message: string, error: unknown) => void } },
): void {
  const isRefusal =
    isAPIError(error) && error.status !== "INTERNAL_SERVER_ERROR";
  if (isRefusal) return;
  logger.error(error instanceof Error ? error.name : "", error);
  const met = capacityIn(error, Date.now());
  const place = meeting.getStore();
  if (place && met) place.met = met;
}

/** Answers with `ask`, or says that the service is out of capacity. */
async function orCapacity(ask: () => Promise<Response>): Promise<Response> {
  const place: { met: OutOfCapacity | null } = { met: null };
  const answer = await meeting.run(place, ask);
  return answer.status >= 500 && place.met !== null
    ? capacityAnswer(place.met, Date.now())
    : answer;
}

/**
 * What a sign-in server of the studio is told, whichever way people sign in.
 * With `accounts`, they come in with their account of the Accounts Center.
 */
export function studioAuth<
  Schema extends { rateLimits: unknown },
  const Plugins extends readonly BetterAuthPlugin[] = [],
>({
  db,
  schema,
  secret,
  site,
  accounts,
  plugins,
}: {
  db: DB;
  schema: Schema;
  secret: Settings.Secret;
  site: string;
  accounts?: AccountsClient;
  /** The app's own. Those of every app come before them. */
  plugins?: Plugins;
}) {
  const shared = [
    authWords(),
    ...(accounts ? [accountsSignIn(accounts), oneSession(accounts)] : []),
  ];
  return {
    ...testSignIn,
    ...(accounts ? { account: { accountLinking: accountsLinking } } : {}),
    // The shared ones add no call that an app makes by name.
    plugins: [...shared, ...(plugins ?? [])],
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        ...schema,
        rateLimit: schema.rateLimits,
      },
      usePlural: true,
    }),
    secret: revealed(secret),
    baseURL: site,
    // Better Auth's own page is in English only. Every app has this one, which
    // is `SignInFailed`.
    onAPIError: {
      errorURL: `${site}${signInFailedPage}`,
      onError: noteFailure,
    },
    advanced: {
      cookiePrefix: cookiePrefixOf(site),
      ipAddress,
    },
    rateLimit: signInLimits,
  };
}

/** The part of a Better Auth server that every app uses the same way. */
export interface AuthServer {
  handler: (request: Request) => Promise<Response>;
  api: {
    getSession: (asked: {
      headers: Headers;
    }) => Promise<{ user: Parameters<typeof studioUserOf>[0] } | null>;
  };
}

/**
 * Who is asking, for everything an app does on its server. `connect` is called
 * for each request, as a Worker has its database only while it answers one.
 */
export function studioIdentity(connect: () => AuthServer) {
  const answer = async ({ request }: { request: Request }) =>
    withRetryAfter(await orCapacity(() => connect().handler(request)));

  /** Who sent these headers, or null for someone who is not signed in. */
  const userOf = async (headers: Headers): Promise<StudioUser | null> => {
    const session = await connect().api.getSession({ headers });
    return session ? studioUserOf(session.user) : null;
  };

  const asking = (headers: Readonly<Record<string, string>>) =>
    Effect.tryPromise(() => userOf(new Headers(Object.entries(headers)))).pipe(
      // They may well be signed in: this is not for them to put right.
      Effect.tapError((error) => {
        const met = capacityIn(error, Date.now());
        return met === null ? Effect.void : Effect.die(met);
      }),
    );

  return {
    /** For the route `/api/auth/$`. */
    handlers: { GET: answer, POST: answer },
    userOf,
    /** What the calls behind `SignedIn` and `Visited` need. */
    layer: Layer.mergeAll(
      Layer.succeed(SignedIn, (call, { headers }) =>
        asking(headers).pipe(
          // Closed when in doubt: who can't be read is not let in.
          Effect.tapError((error) => Effect.logError(error)),
          Effect.orElseSucceed(() => null),
          Effect.flatMap((user) =>
            user
              ? Effect.provideService(call, CurrentUser, user)
              : Effect.fail(new NotSignedIn()),
          ),
        ),
      ),
      Layer.succeed(Visited, (call, { headers }) =>
        Effect.flatMap(Effect.orDie(asking(headers)), (user) =>
          Effect.provideService(call, Visitor, user),
        ),
      ),
    ),
  };
}
