import { createFileRoute } from "@tanstack/react-router";
import { identity } from "../../../lib/auth";

/** Where an assistant reads how to sign in, before it is anyone here. */
export const Route = createFileRoute(
  "/.well-known/oauth-authorization-server/$",
)({
  server: { handlers: identity.handlers },
});
