import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { createFileRoute } from "@tanstack/react-router";
import { group } from "../../rpc/contract";
import { handlersLayer } from "../../rpc/handlers";

export const Route = createFileRoute("/rpc/")({
  server: {
    handlers: {
      POST: ({ request }) => answerRpc(group, handlersLayer, request),
    },
  },
});
