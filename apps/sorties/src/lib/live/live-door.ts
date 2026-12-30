import { Option, Schema } from "effect";
import { ShareToken } from "../inputs";

/** Where a page and the room of a sortie talk, below the site of the app. */
export const livePath = (token: string): string => `/api/share/${token}/live`;

const LIVE_PATH = /^\/api\/share\/([^/]+)\/live$/;
const readToken = Schema.decodeUnknownOption(ShareToken);

/** Which sortie an address asks for, if it is one of those. */
export const liveTokenOf = (pathname: string): Option.Option<string> =>
  Option.flatMap(
    Option.fromNullishOr(LIVE_PATH.exec(pathname)?.[1]),
    readToken,
  );

/**
 * Why a request may not open a socket, or null. A browser sends the cookies of
 * this site from any other too, so only pages of this one are let in.
 */
export function refusalOfSocket(request: Request): Response | null {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }
  return request.headers.get("origin") === new URL(request.url).origin
    ? null
    : new Response("Not from here", { status: 403 });
}
