import { answerRpc } from "@shikanime-studio/app/rpc-server";
import { group } from "./contract";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(group, handlersLayer, request);
