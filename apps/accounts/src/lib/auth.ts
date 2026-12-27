import type { DrizzleD1Database } from "drizzle-orm/d1";
import { oauthProvider } from "@better-auth/oauth-provider";
import { authWords, studioAuth, testSignIn } from "@shikanime-studio/app/auth";
import { betterAuth } from "better-auth";
import { jwt, oneTap } from "better-auth/plugins";
import { env } from "cloudflare:workers";
import * as schema from "../schema";
import { GOOGLE_CLIENT_ID, SITE } from "./config";

export function createAuth(db: DrizzleD1Database<typeof schema>) {
  return betterAuth({
    ...studioAuth({
      db,
      schema: {
        ...schema,
        // usePlural pluralizes the jwt plugin's "jwks" model to "jwkss";
        // bind it to the singular-named drizzle table.
        jwkss: schema.jwks,
      },
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
    }),
    ...testSignIn,
    plugins: [
      authWords(),
      oneTap(),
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
        scopes: ["openid", "profile", "email", "offline_access"],
        grantTypes: ["authorization_code", "refresh_token"],
        allowDynamicClientRegistration: false,
        codeExpiresIn: 600,
        accessTokenExpiresIn: 3600,
        refreshTokenExpiresIn: 2_592_000,
      }),
    ],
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
