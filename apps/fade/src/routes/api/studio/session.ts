import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { SESSION_COOKIE } from "../../../lib/config";
import { cookieOf } from "../../../lib/studio-flow";
import { readSession } from "../../../lib/studio-session";

export const Route = createFileRoute("/api/studio/session")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const user = await readSession(
          env.STUDIO_SESSION_SECRET,
          cookieOf(request, SESSION_COOKIE),
        );
        return Response.json(
          { user },
          {
            headers: { "cache-control": "no-store" },
          },
        );
      },
    },
  },
});
