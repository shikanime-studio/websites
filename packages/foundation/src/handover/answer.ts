import type { HandingApp } from "@shikanime-studio/transfert-sdk/handover";
import type { Rpc, RpcGroup } from "effect/rpc";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { siteOf } from "@shikanime-studio/sdk/site";
import { HandoverRpcs } from "@shikanime-studio/transfert-sdk/handover";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";

type Handlers = Layer.Layer<Rpc.ToHandler<RpcGroup.Rpcs<typeof HandoverRpcs>>>;

/** Answers what comes through a port, for as long as it runs. */
export const answerPort = (port: MessagePort, handlers: Handlers) =>
  Layer.launch(
    RpcServer.layer(HandoverRpcs).pipe(
      Layer.provide(handlers),
      Layer.provide(RpcServer.layerProtocolWorkerRunner),
      Layer.provide(BrowserWorkerRunner.layerMessagePort(port)),
    ),
  );

/**
 * Lets the app that opened this page out of sight ask it. The browser gives the
 * port to a page of that app alone, so nobody else can.
 */
export const answerApp = (app: HandingApp, handlers: Handlers) =>
  Effect.suspend(() => {
    const { port1, port2 } = new MessageChannel();
    window.parent.postMessage(null, {
      targetOrigin: siteOf(app),
      transfer: [port2],
    });
    return answerPort(port1, handlers);
  });
