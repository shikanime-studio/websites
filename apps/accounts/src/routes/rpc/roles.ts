import { createFileRoute } from "@tanstack/react-router";
import { createD1Database } from "../../lib/db";
import { answerRoles } from "../../lib/people/roles-server";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/roles")({
  server: {
    handlers: {
      POST: ({ request }) => answerRoles(request, createD1Database()),
    },
  },
});
