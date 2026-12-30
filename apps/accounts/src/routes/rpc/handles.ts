import { createFileRoute } from "@tanstack/react-router";
import { createD1Database } from "../../lib/db";
import { answerHandles } from "../../lib/handles/handles-server";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/handles")({
  server: {
    handlers: {
      POST: ({ request }) => answerHandles(request, createD1Database()),
    },
  },
});
