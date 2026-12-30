import * as Roles from "@shikanime-studio/accounts-sdk/roles";
import { FadeRpcs } from "@shikanime-studio/fade-sdk/contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Layer } from "effect";
import { identity } from "../lib/auth";
import { accountsClient } from "../lib/secrets";
import { handlersLayer } from "./handlers";

/** What the app asks of others, on its server. */
const services = Layer.merge(identity.layer, Roles.layer(accountsClient));

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    FadeRpcs,
    handlersLayer.pipe(Layer.provideMerge(services)),
    request,
  );
