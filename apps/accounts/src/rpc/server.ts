import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Layer } from "effect";
import { identity } from "../lib/auth";
import { telemetry } from "../lib/telemetry";
import { group } from "./contract";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    group,
    Layer.mergeAll(handlersLayer, identity.layer, telemetry),
    request,
  );
