import { sitemap } from "@shikanime-studio/foundation/sitemap";
import { createFileRoute } from "@tanstack/react-router";
import { Duration, Effect } from "effect";
import { SITE } from "../lib/config";
import { conventionAddress } from "../lib/conventions";
import { createD1Database } from "../lib/db";
import { decided } from "../lib/decided";
import { getAllEvents } from "../lib/items";
import { shownPolicy } from "../lib/policy";

/** Every page that search engines may show: see `publicPage` in the routes. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const events = await getAllEvents(createD1Database());
        const { sitemapKeptFor } = Effect.runSync(decided(shownPolicy));
        const pages = [
          { path: "/" },
          { path: "/explore" },
          ...events.map(({ slug, updatedAt }) => ({
            path: conventionAddress(slug),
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
