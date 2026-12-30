import { failureHandlers } from "@shikanime-studio/app/failure-handlers";
import { createFileRoute } from "@tanstack/react-router";
import { telemetry } from "../../lib/telemetry";

export const Route = createFileRoute("/api/failures")({
  server: { handlers: failureHandlers(telemetry) },
});
