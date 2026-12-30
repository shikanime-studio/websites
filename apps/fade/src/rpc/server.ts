import { FadeRpcs } from "@shikanime-studio/fade-sdk/contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Layer } from "effect";
import { identity } from "../lib/auth";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(FadeRpcs, Layer.merge(handlersLayer, identity.layer), request);
