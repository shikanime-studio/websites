import type { ProgramPolicy } from "./policy";
import { cimd } from "@better-auth/cimd";
import { oauthProvider } from "@better-auth/oauth-provider";
import { handlesScope, newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import {
  revealed,
  studioAuth,
  studioIdentity,
} from "@shikanime-studio/foundation/auth/server";
import {
  assistantNamed,
  assistantScopes,
  programsScope,
} from "@shikanime-studio/sdk/assistants";
import {
  ownScopes,
  signInScopes,
  studioScopes,
} from "@shikanime-studio/sdk/scopes";
import { betterAuth } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { admin, jwt, oneTap } from "better-auth/plugins";
import { Duration, Effect } from "effect";
import { openDatabase } from "../platform";
import * as schema from "../schema";
import { developmentAddresses, readPage } from "./assistants";
import { GOOGLE_CLIENT_ID, SITE } from "./config";
import { decided } from "./decided";
import { closedHandlePaths, handlePlugin } from "./handles/handle-plugin";
import { programPolicy } from "./policy";
import { access, may, roleOf, roles, STUDIO } from "./roles";
import { authSecret, googleSecret } from "./secrets";
import { sessionEndPlugin } from "./session-end";

const roleOfUser = (user: Record<string, unknown> | undefined) => {
  const { role } = user ?? {};
  return roleOf(role);
};

const refuseBefore = createAuthMiddleware(async (ctx) => {
  switch (ctx.path) {
    // An admin who gave up the role by mistake could leave nobody to give it.
    case "/admin/set-role": {
      const session = await getSessionFromCtx(ctx);
      // Read as the call itself reads it, so that no other spelling gets by.
      if (session && String(ctx.body?.userId) === session.user.id) {
        throw new APIError("FORBIDDEN", { message: "Not your own role" });
      }
      return;
    }
    // A stranger would otherwise be told first that a handle is taken.
    case "/update-user":
      if (!(await getSessionFromCtx(ctx))) throw new APIError("UNAUTHORIZED");
  }
});

/** How long what a program was given goes on, as Better Auth asks for it. */
const lasting = (policy: ProgramPolicy) => ({
  codeExpiresIn: Duration.toSeconds(policy.codeHoldsFor),
  accessTokenExpiresIn: Duration.toSeconds(policy.accessHoldsFor),
  refreshTokenExpiresIn: Duration.toSeconds(policy.signInHoldsFor),
  refreshTokenReuseInterval: Duration.toSeconds(policy.renewTogether),
});

/** What an app may ask of someone, and who may look after which app. */
const provider = () =>
  oauthProvider({
    loginPage: "/login",
    consentPage: "/consent",
    scopes: [
      ...studioScopes,
      newsScope,
      handlesScope,
      programsScope,
      ...Object.values(ownScopes),
      ...Object.values(assistantScopes),
    ],
    // An assistant gets in with these at most, whatever its page asks for.
    clientRegistrationDefaultScopes: [
      ...signInScopes,
      ...Object.values(assistantScopes),
    ],
    // An assistant is not linked to the apps one by one, as it is new to all of
    // them. What a client may ask for is in its scopes, and in those of the app.
    enforcePerClientResources: false,
    ...(import.meta.env.DEV && { resources: developmentAddresses }),
    // The last is for an app that speaks in its own name.
    grantTypes: ["authorization_code", "refresh_token", "client_credentials"],
    allowDynamicClientRegistration: false,
    clientPrivileges: ({ user, action }) =>
      may(roleOfUser(user), "app", action),
    // Admins look after the studio's apps together, others after theirs.
    clientReference: ({ user }) =>
      may(roleOfUser(user), "app", "oversee") ? STUDIO : undefined,
    ...lasting(Effect.runSync(decided(programPolicy))),
  });

/**
 * Lets in the assistants that are known, by the page that says who each is. No
 * other app can make itself known here.
 */
const assistants = () =>
  cimd({
    fetchClientMetadataResource: readPage,
    metadataProfile: "mcp-2026-07-28",
    isMetadataDocumentUrlAllowed: (address) =>
      assistantNamed(address) !== undefined,
  });

/**
 * Signs this server's own tokens. The provider derives its issuer from this
 * one, and falls back to the baseURL. Its path must match that of the calls, so
 * that the provider's well-known metadata resolve under /api/auth.
 */
const signer = () => jwt({ jwt: { issuer: `${SITE}/api/auth` } });

const studio = () =>
  studioAuth({
    db: openDatabase(),
    schema: {
      ...schema,
      // usePlural pluralizes the jwt plugin's "jwks" model to "jwkss";
      // bind it to the singular-named drizzle table.
      jwkss: schema.jwks,
    },
    secret: authSecret,
    site: SITE,
    plugins: [
      oneTap(),
      admin({ ac: access, roles, defaultRole: "user" }),
      signer(),
      provider(),
      assistants(),
      handlePlugin(),
      sessionEndPlugin(),
    ],
  });

export function createAuth() {
  return betterAuth({
    ...studio(),
    hooks: { before: refuseBefore },
    disabledPaths: [...closedHandlePaths],
    // Local Playwright runs sign up from the same origin as baseURL.
    ...(import.meta.env.DEV
      ? { trustedOrigins: ["http://localhost:3101"] }
      : {}),
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: revealed(googleSecret),
      },
    },
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
