import { createFileRoute } from "@tanstack/react-router";
import { links } from "../lib/addresses";

export const Route = createFileRoute("/sitemap-index.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(links.sitemap(), {
          headers: { "content-type": "application/xml" },
        }),
    },
  },
});
