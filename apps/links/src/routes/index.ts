import { studioSite } from "@shikanime-studio/design/apps";
import { createFileRoute } from "@tanstack/react-router";

/** Nobody's page: the studio's own site is the first one. */
export const Route = createFileRoute("/")({
  server: {
    handlers: {
      GET: () =>
        new Response(null, {
          status: 301,
          headers: { location: studioSite.href },
        }),
    },
  },
});
