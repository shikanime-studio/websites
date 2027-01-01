import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { RpcGroup } from "effect/rpc";
import {
  siteSignIn,
  visitorPath,
  VisitorRpcs,
} from "@shikanime-studio/accounts-sdk/visitor";
import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { askApp } from "@shikanime-studio/sdk/ask";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Settings } from "@shikanime-studio/std";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { sessionPolicy } from "./policy";

const accounts = siteOf("accounts");

const { patience } = Effect.runSync(
  Settings.decided(import.meta.env)(sessionPolicy),
);

/** With the cookies of Accounts, which is on the same domain. */
const send: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

const ask = <A, E>(use: Parameters<typeof askApp<Calls, A, E>>[2]) =>
  askApp(
    VisitorRpcs,
    { url: `${accounts}${visitorPath}`, within: patience },
    use,
  ).pipe(Effect.provideService(FetchHttpClient.Fetch, send), Effect.runPromise);
type Calls = RpcGroup.Rpcs<typeof VisitorRpcs>;

const signedIn = (user: StudioUser | null) => ({
  data: user && { user },
  error: null,
});

/**
 * Who is signed in to Accounts. The site has no accounts of its own, and no
 * server that asks: the page does.
 */
export const session = studioSession({
  getSession: () => ask((app) => app.whoIsHere()).then(signedIn),
  signIn: {
    social: ({ callbackURL }) => {
      // Accounts leads back to a page of the site, without what its address asks.
      const { pathname } = new URL(callbackURL, window.location.origin);
      window.location.assign(siteSignIn(accounts, pathname));
      return Promise.resolve(signedIn(null));
    },
  },
  signOut: () => ask((app) => app.signOut()).then(() => signedIn(null)),
});
