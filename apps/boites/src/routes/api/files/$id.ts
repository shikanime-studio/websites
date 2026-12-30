import { createFileRoute } from "@tanstack/react-router";
import { visitorOf } from "../../../lib/callers";
import { answerFile } from "../../../lib/file-answer";
import { telemetry } from "../../../lib/telemetry";
import { workerStore } from "../../../lib/worker-store";

export const Route = createFileRoute("/api/files/$id")({
  server: {
    handlers: {
      GET: ({ request, params: { id } }) =>
        answerFile(request, id, {
          store: workerStore(),
          callerOf: visitorOf,
          telemetry,
        }),
    },
  },
});
