import { createFileRoute } from "@tanstack/react-router";
import { sendingOptions } from "../../lib/sending/sending-options";
import { answerSending } from "../../lib/sending/sending-server";

/** What the other apps of the studio ask, for someone who allowed them to. */
export const Route = createFileRoute("/rpc/sending")({
  server: {
    handlers: {
      POST: ({ request }) => answerSending(request, sendingOptions()),
    },
  },
});
