import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Option } from "effect";
import {
  ACCOUNTS_SITE,
  CALLBACK_PATH,
  SESSION_COOKIE,
  SITE,
} from "../../../lib/config";
import {
  cookieOf,
  FLOW_COOKIE,
  readFlow,
  readPerson,
  readToken,
} from "../../../lib/studio-flow";
import { signSession } from "../../../lib/studio-session";

/** `SignInFailed` says it, in the language of the reader. */
function fail(code: string) {
  return new Response(null, {
    status: 302,
    headers: { location: `/sign-in-failed?error=${encodeURIComponent(code)}` },
  });
}

export const Route = createFileRoute("/api/studio/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const cookie = cookieOf(request, FLOW_COOKIE);
        if (!code || !state || !cookie) {
          return fail(url.searchParams.get("error") ?? "missing_code_or_state");
        }
        const flow = Option.getOrNull(readFlow(cookie));
        if (!flow) return fail("unreadable_flow_cookie");
        if (flow.state !== state) return fail("state_mismatch");

        const tokenResponse = await fetch(
          `${ACCOUNTS_SITE}/api/auth/oauth2/token`,
          {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              grant_type: "authorization_code",
              code,
              redirect_uri: `${SITE}${CALLBACK_PATH}`,
              client_id: "fade",
              client_secret: env.ACCOUNTS_CLIENT_SECRET,
              code_verifier: flow.verifier,
            }),
          },
        );
        if (!tokenResponse.ok) {
          return fail(
            `token_rejected_${String(tokenResponse.status)}`,
          );
        }
        const token = Option.getOrNull(await readToken(tokenResponse));
        if (!token) return fail("no_access_token");

        const userInfoResponse = await fetch(
          `${ACCOUNTS_SITE}/api/auth/oauth2/userinfo`,
          { headers: { authorization: `Bearer ${token.access_token}` } },
        );
        if (!userInfoResponse.ok) {
          return fail(`userinfo_rejected_${String(userInfoResponse.status)}`);
        }
        const user = Option.getOrNull(await readPerson(userInfoResponse));
        if (!user) return fail("incomplete_identity");
        const session = await signSession(env.STUDIO_SESSION_SECRET, user);

        return new Response(null, {
          status: 302,
          headers: {
            location: flow.isQuiet ? "/api/studio/session" : "/",
            "set-cookie": `${SESSION_COOKIE}=${encodeURIComponent(session)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${
              import.meta.env.DEV ? "" : "; Secure"
            }`,
          },
        });
      },
    },
  },
});
