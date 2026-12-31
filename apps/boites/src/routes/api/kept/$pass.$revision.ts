import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { answerKept } from "../../../lib/kept-answer";
import { authSecret } from "../../../lib/secrets";
import { telemetry } from "../../../lib/telemetry";
import { workerStore } from "../../../lib/worker-store";

export const Route = createFileRoute("/api/kept/$pass/$revision")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        answerKept(request, params, {
          store: workerStore(),
          secret: Effect.runSync(authSecret),
          telemetry,
        }),
    },
  },
});
