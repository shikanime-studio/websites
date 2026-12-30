import type { BoitesOptions } from "./server";
import { appsOf, callersOf } from "@shikanime-studio/sdk/caller";
import { identity } from "./auth";
import { ACCOUNTS_SITE, SITE } from "./config";
import { createD1Database } from "./db";
import { findPerson } from "./person";

const asked = { accountsSite: ACCOUNTS_SITE, site: SITE };
const personOf = callersOf({ ...asked, access: "files" });
const appOf = appsOf({ ...asked, access: "boxes" });

/** What Boites is called where it says which app made something. */
const Self = "boites";

/** Someone on a page of Boites itself, by their cookie. */
export async function visitorOf(headers: Headers) {
  const user = await identity.userOf(headers);
  const person = user && (await findPerson(createD1Database(), user.id));
  return person ? { app: Self, person } : null;
}

/**
 * Who asks for something. The pages of the other apps are of the same site for
 * a browser, which then sends the cookie of Boites along. So the cookie counts
 * only from a page of Boites, and all others show what Accounts signed.
 */
export const callerOf: BoitesOptions["callerOf"] = async (headers) => {
  if (headers.get("origin") === SITE) return visitorOf(headers);
  const caller = await personOf(headers);
  if (caller) return { app: caller.app, person: caller.subject };
  const app = await appOf(headers);
  return app === null ? null : { app, person: null };
};
