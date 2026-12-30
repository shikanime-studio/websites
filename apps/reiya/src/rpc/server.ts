import type { Permission } from "../lib/sorties";
import { ReiyaRpcs } from "@shikanime-studio/reiya-sdk/contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import * as About from "@shikanime-studio/sorties-sdk/about";
import { Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import { SORTIES_SITE } from "../lib/config";
import * as Sorties from "../lib/sorties";
import { telemetry } from "../lib/telemetry";
import { handlersLayer } from "./handlers";

/** The access token of a linked account, which better-auth renews when it is old. */
const tokenOf = async ({ id, userId }: Permission) => {
  const { accessToken } = await createAuth().api.getAccessToken({
    body: { accountId: id, userId },
  });
  return accessToken;
};

/** What the app is made of, on its server. */
const services = Layer.mergeAll(
  Sorties.layer(tokenOf).pipe(
    Layer.provide(About.layer({ site: SORTIES_SITE })),
  ),
  identity.layer,
  telemetry,
);

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    ReiyaRpcs,
    handlersLayer.pipe(Layer.provideMerge(services)),
    request,
  );
