import type { SiteName } from "@shikanime-studio/sdk/site";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import { studioSite } from "@shikanime-studio/design/apps";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Struct } from "effect";

const sites = new Set([
  ...Struct.keys(oneTapApps).map((app: SiteName) =>
    siteOf(app, undefined, false),
  ),
  // The studio's own site, at its two addresses.
  studioSite.href,
  studioSite.href.replace("//", "//www."),
]);

const development = /^http:\/\/localhost(?::\d+)?$/;

/** Whether this is the origin of one of the studio's apps, or of its site. */
export const isStudioOrigin = (
  origin: string,
  isDevelopment: boolean = import.meta.env.DEV,
): boolean => sites.has(origin) || (isDevelopment && development.test(origin));

/**
 * Lets the pages of the studio's apps, and no others, call `answer` of the app
 * at `site`, with its cookies. A server sends no origin, and brings no cookies.
 */
export async function forStudioPages(
  request: Request,
  answer: (request: Request) => Promise<Response>,
  { site, isDevelopment }: { site: string; isDevelopment?: boolean },
): Promise<Response> {
  const origin = request.headers.get("origin");
  const isLetIn =
    origin === null || origin === site || isStudioOrigin(origin, isDevelopment);
  if (!isLetIn) {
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
