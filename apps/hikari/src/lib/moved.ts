/** Where Sorties is. It answers every address that Hikari had. */
export const SORTIES = "https://sorties.shikanime.studio";

/**
 * Hikari left a worker in the browsers that opened it, which kept its pages. A
 * browser refuses one that comes from another address, so this one takes its
 * place, empties what was kept and removes itself.
 */
const RETIRE = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
    })(),
  );
});
`;

/**
 * The same page on Sorties. A browser remembers a permanent redirect for good,
 * so this one is temporary: Hikari can still come back.
 */
export function moved(request: Request): Response {
  const { pathname, search } = new URL(request.url);
  if (pathname === "/sw.js") {
    return new Response(RETIRE, {
      headers: {
        "cache-control": "no-store",
        "content-type": "text/javascript; charset=utf-8",
      },
    });
  }
  return new Response(null, {
    status: 307,
    headers: { location: `${SORTIES}${pathname}${search}` },
  });
}
