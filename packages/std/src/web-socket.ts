/**
 * Why a request may not open a socket, or null. A browser sends the cookies of
 * a site from any other too, so only pages of the same one are let in.
 */
export function refusalOfSocket(request: Request): Response | null {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }
  return request.headers.get("origin") === new URL(request.url).origin
    ? null
    : new Response("Not from here", { status: 403 });
}
