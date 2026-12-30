import { createFileRoute } from "@tanstack/react-router";
import { studio } from "../lib/addresses";

export const Route = createFileRoute("/sitemap-index.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(studio.sitemap(), {
          headers: { "content-type": "application/xml" },
        }),
    },
  },
});
