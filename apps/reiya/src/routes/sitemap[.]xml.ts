import { sitemap } from "@shikanime-studio/foundation/sitemap";
import { createFileRoute } from "@tanstack/react-router";
import { Duration, Effect } from "effect";
import { SITE } from "../lib/config";
import { conventionAddress } from "../lib/conventions";
import { decided } from "../lib/decided";
import { getAllEvents, getAllItemIds, getAllMakers } from "../lib/items";
import { shownPolicy } from "../lib/policy";
import { openDatabase } from "../platform";

/** Every page that search engines may show: see `publicPage` in the routes. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const db = openDatabase();
        const [events, items, makers] = await Promise.all([
          getAllEvents(db),
          getAllItemIds(db),
          getAllMakers(db),
        ]);
        const { sitemapKeptFor } = Effect.runSync(decided(shownPolicy));
        const pages = [
          { path: "/" },
          { path: "/explore" },
          ...events.map(({ slug, updatedAt }) => ({
            path: conventionAddress(slug),
            updatedAt,
          })),
          ...items.map(({ id, updatedAt }) => ({
            path: `/items/${id}`,
            updatedAt,
          })),
          ...makers.map(({ id, updatedAt }) => ({
            path: `/artists/${id}`,
            updatedAt,
          })),
        ];
        return new Response(sitemap(SITE, pages), {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": `public, max-age=${String(Duration.toSeconds(sitemapKeptFor))}`,
          },
        });
      },
    },
  },
});
