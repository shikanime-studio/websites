import { ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Layer } from "effect";
import { telemetry } from "../lib/telemetry";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(ReiyaRpcs, Layer.merge(handlersLayer, telemetry), request);
