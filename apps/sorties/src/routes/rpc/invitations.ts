import { createFileRoute } from "@tanstack/react-router";
import { createD1Database } from "../../lib/db";
import { answerInvitations } from "../../lib/sortie/invitations-server";
import { telemetry } from "../../lib/telemetry";

/** Where another app asks what the links of sorties open. */
export const Route = createFileRoute("/rpc/invitations")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerInvitations(request, { db: createD1Database(), telemetry }),
    },
  },
});
