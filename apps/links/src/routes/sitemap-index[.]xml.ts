import { createFileRoute } from "@tanstack/react-router";
import { sitemap } from "../lib/addresses";

export const Route = createFileRoute("/sitemap-index.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(sitemap(), {
          headers: { "content-type": "application/xml" },
        }),
    },
  },
});
