import { createFileRoute } from "@tanstack/react-router";
import { hakurei } from "../lib/addresses";

export const Route = createFileRoute("/sitemap-index.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(hakurei.sitemap(), {
          headers: { "content-type": "application/xml" },
        }),
    },
  },
});
