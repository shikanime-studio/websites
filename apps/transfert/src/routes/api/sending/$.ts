import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { decided } from "../../../lib/decided";
import { allowedPolicy } from "../../../lib/policy";
import { sendingOptions } from "../../../lib/sending/sending-options";
import { allowPages, receiveFile } from "../../../lib/sending/sending-server";

/** The files that the other apps of the studio send, one in each request. */
export const Route = createFileRoute("/api/sending/$")({
  server: {
    handlers: {
      OPTIONS: () => allowPages(Effect.runSync(decided(allowedPolicy))),
      PUT: ({ request }) => receiveFile(request, sendingOptions()),
    },
  },
});
