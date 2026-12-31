import { createFileRoute } from "@tanstack/react-router";
import { answerRoles } from "../../lib/people/roles-server";
import { openDatabase } from "../../platform";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/roles")({
  server: {
    handlers: {
      POST: ({ request }) => answerRoles(request, openDatabase()),
    },
  },
});
