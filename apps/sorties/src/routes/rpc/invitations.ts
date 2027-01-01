import { createFileRoute } from "@tanstack/react-router";
import { answerInvitations } from "../../lib/sortie/invitations-server";
import { telemetry } from "../../lib/telemetry";
import { openDatabase } from "../../platform";

/** Where another app asks what the links of sorties open. */
export const Route = createFileRoute("/rpc/invitations")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerInvitations(request, { db: openDatabase(), telemetry }),
    },
  },
});
