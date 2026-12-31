import type { HandingApp } from "@shikanime-studio/transfert-sdk/handover";
import type { RpcClient as RpcClientModule, RpcGroup } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { HandoverPatience } from "../usual";
import { BrowserWorker } from "@effect/platform-browser";
import {
  handoverPage,
  HandoverRpcs,
} from "@shikanime-studio/transfert-sdk/handover";
import { Effect, Layer } from "effect";
import { RpcClient } from "effect/rpc";
import { TransfertAway } from "../sending/failures";

/** Asks what the page of Transfert that is open out of sight answers. */
export type Transfert = RpcClientModule.RpcClient<
  RpcGroup.Rpcs<typeof HandoverRpcs>,
  RpcClientError
>;

const makeFrame = Effect.acquireRelease(
  Effect.sync(() => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    return frame;
  }),
  (frame) => Effect.sync(() => frame.remove()),
);

/** Opens the page, which gives a port to talk to it once it is ready. */
const openPort = Effect.fnUntraced(function* (address: string) {
  const { origin } = new URL(address);
  const frame = yield* makeFrame;
  return yield* Effect.callback<MessagePort>((resume) => {
    const listen = ({ origin: from, source, ports: [port] }: MessageEvent) => {
      if (from !== origin || source !== frame.contentWindow || !port) return;
      resume(Effect.succeed(port));
    };
    window.addEventListener("message", listen);
    frame.src = address;
    document.body.appendChild(frame);
    return Effect.sync(() => window.removeEventListener("message", listen));
  });
});

/** The page of Transfert out of sight, for as long as the scope. */
export const openTransfert = (
  site: string,
  app: HandingApp,
  patience: Pick<HandoverPatience, "open">,
) =>
  Effect.gen(function* () {
    const port = yield* openPort(handoverPage(site, app));
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolWorker({ size: 1, concurrency: 8 }).pipe(
        Layer.provide(BrowserWorker.layer(() => port)),
      ),
    );
    const transfert: Transfert = yield* Effect.provide(
      RpcClient.make(HandoverRpcs),
      protocol,
    );
    return transfert;
  }).pipe(
    Effect.timeout(patience.open),
    Effect.mapError((cause) => new TransfertAway({ cause })),
  );
