import { createFileRoute } from "@tanstack/react-router";
import { answerHandles } from "../../lib/handles/handles-server";
import { openDatabase } from "../../platform";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/handles")({
  server: {
    handlers: {
      POST: ({ request }) => answerHandles(request, openDatabase()),
    },
  },
});
