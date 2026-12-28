import { createFileRoute } from "@tanstack/react-router";
import { createAuth } from "../lib/auth";
import { createD1Database } from "../lib/db";
import { openNews } from "../lib/news";

/** Where a notice of the device leads: to its page, with the news read. */
export const Route = createFileRoute("/news/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const session = await createAuth().api.getSession({
          headers: request.headers,
        });
        const page =
          session &&
          (await openNews(
            createD1Database(),
            session.user.id,
            params.id,
            new Date(),
          ));
        return new Response(null, {
          status: 302,
          headers: { location: page ?? "/", "cache-control": "no-store" },
        });
      },
    },
  },
});
