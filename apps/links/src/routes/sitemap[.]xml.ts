import { sitemap } from "@shikanime-studio/foundation/sitemap";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../lib/config";
import { handles, pageOf } from "../lib/profiles";

/** Every page that search engines may show. Those that people make are not. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(
          sitemap(SITE, [
            { path: "/" },
            ...handles.map((handle) => ({ path: pageOf(handle) })),
          ]),
          {
            headers: {
              "content-type": "application/xml; charset=utf-8",
              "cache-control": "public, max-age=3600",
            },
          },
        ),
    },
  },
});
