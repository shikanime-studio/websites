import { createFileRoute } from "@tanstack/react-router";
import { handleRpc } from "../../rpc/server";

export const Route = createFileRoute("/rpc/")({
  server: {
    handlers: {
      POST: ({ request }) => handleRpc(request),
    },
  },
});
