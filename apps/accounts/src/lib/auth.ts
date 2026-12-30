import { oauthProvider } from "@better-auth/oauth-provider";
import { handlesScope } from "@shikanime-studio/app/access/handles-scope";
import { ownScopes, studioScopes } from "@shikanime-studio/app/access/scopes";
import { studioAuth, studioIdentity } from "@shikanime-studio/app/auth/server";
import { newsScope } from "@shikanime-studio/app/news/scope";
import { betterAuth } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { admin, jwt, oneTap } from "better-auth/plugins";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { GOOGLE_CLIENT_ID, SITE } from "./config";
import { createD1Database } from "./db";
import { closedHandlePaths, handlePlugin } from "./handles/handle-plugin";
import { closedPaths, projectPlugin } from "./projects/project-plugin";
import { access, may, roleOf, roles, STUDIO } from "./roles";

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

export function createAuth() {
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema: {
        ...schema,
        // usePlural pluralizes the jwt plugin's "jwks" model to "jwkss";
        // bind it to the singular-named drizzle table.
        jwkss: schema.jwks,
      },
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
      plugins: [
        oneTap(),
        admin({ ac: access, roles, defaultRole: "user" }),
        // Signs this server's own tokens; the provider derives its issuer from
        // this plugin's jwt.issuer option (falls back to baseURL).
        jwt({
          jwt: {
            // Issuer pathname must match the auth base path so the provider's
            // well-known metadata hooks resolve under /api/auth.
            issuer: `${SITE}/api/auth`,
          },
        }),
        oauthProvider({
          loginPage: "/login",
          consentPage: "/consent",
          scopes: [
            ...studioScopes,
            newsScope,
            handlesScope,
            ...Object.values(ownScopes),
          ],
          // The last is for an app that speaks in its own name.
          grantTypes: [
            "authorization_code",
            "refresh_token",
            "client_credentials",
          ],
          allowDynamicClientRegistration: false,
          clientPrivileges: ({ user, action }) =>
            may(roleOfUser(user), "app", action),
          // Admins look after the studio's apps together, others after theirs.
          clientReference: ({ user }) =>
            may(roleOfUser(user), "app", "oversee") ? STUDIO : undefined,
          codeExpiresIn: 600,
          accessTokenExpiresIn: 3600,
          refreshTokenExpiresIn: 2_592_000,
        }),
        projectPlugin(),
        handlePlugin(),
      ],
    }),
    hooks: { before: refuseBefore },
    disabledPaths: [...closedPaths, ...closedHandlePaths],
    // Local Playwright runs sign up from the same origin as baseURL.
    ...(import.meta.env.DEV
      ? { trustedOrigins: ["http://localhost:3101"] }
      : {}),
    socialProviders: {
      google: {
        clientId: GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
    },
  });
}

/** Who is asking this app. */
export const identity = studioIdentity(createAuth);
