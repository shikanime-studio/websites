import type { SiteName } from "@shikanime-studio/sdk/site";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Struct } from "effect";
import { SITE } from "./config";

const sites = new Set(
  Struct.keys(oneTapApps).map((app: SiteName) => siteOf(app, undefined, false)),
);

const development = /^http:\/\/localhost(?::\d+)?$/;

/** Whether pages of this origin may ask Accounts about who is signed in. */
export const isStudioOrigin = (
  origin: string,
  isDevelopment: boolean = import.meta.env.DEV,
): boolean =>
  origin === SITE ||
  sites.has(origin) ||
  (isDevelopment && development.test(origin));

/**
 * Lets the pages of the studio's apps, and no others, call `answer` with the
 * cookies of Accounts. A server sends no origin, and brings no cookies.
 */
export async function forStudioPages(
  request: Request,
  answer: (request: Request) => Promise<Response>,
  isDevelopment?: boolean,
): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && !isStudioOrigin(origin, isDevelopment)) {
    return new Response("forbidden", {
      status: 403,
      headers: { vary: "origin" },
    });
  }
  const isAsking = request.method === "OPTIONS";
  const response = isAsking
    ? new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-methods": "POST",
          // Those of a call: what it holds, and how it is followed.
          "access-control-allow-headers":
            request.headers.get("access-control-request-headers") ?? "",
          "access-control-max-age": "86400",
        },
      })
    : await answer(request);
  if (origin === null) return response;
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-credentials", "true");
  headers.append("vary", "origin");
  return new Response(response.body, { status: response.status, headers });
}
