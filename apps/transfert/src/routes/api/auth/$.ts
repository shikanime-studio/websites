import { createFileRoute } from "@tanstack/react-router";
import { identity } from "../../../lib/auth";

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: identity.handlers },
});
