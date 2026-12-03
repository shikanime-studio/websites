import { createFileRoute } from "@tanstack/react-router";
import { createAuth } from "../../../lib/auth";
import { createD1Database } from "../../../lib/db";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }: { request: Request }) => {
        const db = createD1Database();
        return createAuth(db).handler(request);
      },
      POST: ({ request }: { request: Request }) => {
        const db = createD1Database();
        return createAuth(db).handler(request);
      },
    },
  },
});
