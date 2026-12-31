import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { SupportRpcs } from "@shikanime-studio/support-sdk/contract";
import { Layer } from "effect";
import { accountsLayer } from "../lib/accounts";
import { identity } from "../lib/auth";
import { telemetry } from "../lib/telemetry";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    SupportRpcs,
    Layer.mergeAll(
      Layer.provide(handlersLayer, accountsLayer),
      identity.layer,
      telemetry,
    ),
    request,
  );
