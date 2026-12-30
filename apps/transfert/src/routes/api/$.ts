import { createFileRoute } from "@tanstack/react-router";
import { apiHttp } from "../../rpc/server";

/**
 * Bridge to the HttpApi of `rpc/contract.ts`: everything under /api/transfers.
 * The routes with an address of their own, such as /api/t/$ for the contents of
 * files and /api/auth/$, take precedence over this one.
 */
export const Route = createFileRoute("/api/$")({
  server: {
    handlers: {
      POST: ({ request }) => apiHttp(request),
      GET: ({ request }) => apiHttp(request),
      PATCH: ({ request }) => apiHttp(request),
      DELETE: ({ request }) => apiHttp(request),
    },
  },
});
