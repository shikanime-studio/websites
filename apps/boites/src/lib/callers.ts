import type { FindCaller } from "./boxes";
import { appsOf, callersOf } from "@shikanime-studio/sdk/caller";
import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { identity } from "./auth";
import { Self } from "./boxes";
import { ACCOUNTS_SITE, SITE } from "./config";
import { createD1Database } from "./db";
import { findPerson } from "./person";

const asked = { accountsSite: ACCOUNTS_SITE, site: SITE };
const personOf = callersOf({ ...asked, access: "files" });
const appOf = appsOf({ ...asked, access: "boxes" });

/** Someone on a page of Boites itself, by their cookie. */
export const visitorOf: FindCaller = (headers) =>
  Effect.tryPromise({
    try: async () => {
      const user = await identity.userOf(headers);
      const person = user && (await findPerson(createD1Database(), user.id));
      return person ? { app: Self, person } : null;
    },
    catch: () => new Unavailable({ message: "Nobody said who asks." }),
  });

const tokenCaller = Effect.fnUntraced(function* (headers: Headers) {
  const caller = yield* personOf(headers);
  if (caller) return { app: caller.app, person: caller.subject };
  const app = yield* appOf(headers);
  return app === null ? null : { app, person: null };
});

/**
 * Who asks for something. The pages of the other apps are of the same site for
 * a browser, which then sends the cookie of Boites along. So the cookie counts
 * only from a page of Boites, and all others show what Accounts signed.
 */
export const callerOf: FindCaller = (headers) =>
  headers.get("origin") === SITE
    ? visitorOf(headers)
    : Effect.mapError(
        tokenCaller(headers),
        () => new Unavailable({ message: "Accounts did not answer." }),
      );
