import {
  assistantAddress,
  assistantApps,
  assistantNamed,
  assistantScopes,
  programsAddress,
  programsClient,
  programsScope,
} from "@shikanime-studio/sdk/assistants";
import { signInScopes } from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";

/** The assistants from elsewhere that Accounts lets in, and to what. */

/**
 * The addresses that the apps have for assistants while they are worked on.
 * Those of the real apps are in a migration, as looking for each of them would
 * slow down every request.
 */
export const developmentAddresses = [
  {
    identifier: programsAddress(siteOf("accounts", undefined, true)),
    name: programsClient,
    accessTokenTtl: 600,
    allowedScopes: ["offline_access", programsScope],
  },
  ...assistantApps.map((app) => ({
    identifier: assistantAddress(siteOf(app, undefined, true)),
    name: app,
    // An app can't tell when access is taken back, so it has to be asked for
    // again soon.
    accessTokenTtl: 600,
    allowedScopes: [...signInScopes, assistantScopes[app]],
  })),
];

const isRedirect = ({ status }: Response) => status >= 300 && status < 400;

/**
 * Reads the page of an assistant, or the keys beside it. It goes to the makers
 * that are known and nowhere else, even when such a page leads on.
 */
export async function readPage(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const address = input instanceof Request ? input.url : String(input);
  if (assistantNamed(address) === undefined) {
    return new Response(null, { status: 403 });
  }
  // A Worker can't be told to fail on a redirect, only not to follow it.
  const answer = await fetch(input, { ...init, redirect: "manual" });
  return isRedirect(answer) ? new Response(null, { status: 502 }) : answer;
}
