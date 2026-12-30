import { sitemap } from "@shikanime-studio/foundation/sitemap";
import { createFileRoute } from "@tanstack/react-router";
import { addressOf } from "../lib/addresses";
import { docsPages } from "../lib/pages";
import { docsSite } from "../lib/site";

export const Route = createFileRoute("/sitemap-index.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(
          sitemap(
            docsSite.site,
            docsPages.map(({ path }) => ({ path: addressOf(path) })),
          ),
          { headers: { "content-type": "application/xml" } },
        ),
    },
  },
});
