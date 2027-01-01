import { createFileRoute } from "@tanstack/react-router";
import { handleSessionEnd } from "../../rpc/session-end";

/** What the servers of the other apps ask when someone signs out there. */
export const Route = createFileRoute("/rpc/session-end")({
  server: {
    handlers: {
      POST: ({ request }) => handleSessionEnd(request),
    },
  },
});
