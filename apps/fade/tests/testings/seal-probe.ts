import { Effect, Schema } from "effect";
import { Rpc, RpcClient, RpcGroup } from "effect/rpc";
import { sealedProtocol } from "../../../../packages/effects/src/seal";

const ProbeRpcs = RpcGroup.make(
  /** The ways out of the seal that are open. */
  Rpc.make("probe", {
    payload: { address: Schema.String },
    success: Schema.Array(Schema.String),
  }),
);

/**
 * For the worker in the seal: tries each way out, and says which are open. It
 * is plain text without imports, so it speaks as Effect RPC does by itself.
 */
const Probe = `onmessage = async ({ data: [, request] }) => {
  if (request?._tag !== "Request") return;
  const { address } = request.payload;
  const open = [];
  const attempt = async (name, run) => {
    try {
      if (await run()) open.push(name);
    } catch {}
  };
  await attempt("fetch", () => fetch(address).then(() => true));
  await attempt("socket", () => new Promise((resolve) => {
    const socket = new WebSocket(address.replace("http", "ws"));
    socket.onopen = () => resolve(true);
    socket.onerror = () => resolve(false);
  }));
  await attempt("script", () => { importScripts(address); return true; });
  await attempt("module", () => import(address).then(() => true));
  await attempt("request", () => {
    const request = new XMLHttpRequest();
    request.open("GET", address, false);
    request.send();
    return true;
  });
  await attempt("database", () => indexedDB.open("fade-effects"));
  await attempt("caches", () => caches.keys());
  await attempt("files", () => navigator.storage.getDirectory());
  await attempt("page", () => typeof document !== "undefined");
  await attempt("eval", () => eval("true"));
  await attempt("Function", () => new Function("return true")());
  await attempt("nothing is wrong with this list", () => true);
  const exit = { _tag: "Success", value: open };
  postMessage([1, { _tag: "Exit", requestId: request.id, exit }]);
};
postMessage([0]);`;

/** What a script in the seal gets to. */
export const openInSeal = (address: string): Promise<readonly string[]> =>
  RpcClient.make(ProbeRpcs).pipe(
    Effect.flatMap((worker) => worker.probe({ address })),
    Effect.scoped,
    Effect.provide(sealedProtocol(Probe)),
    Effect.runPromise,
  );

/** What the page hears of a script that stops with this error. */
export const stopInSeal = (message: string): Promise<string> =>
  RpcClient.make(ProbeRpcs).pipe(
    Effect.flatMap((worker) => worker.probe({ address: "" })),
    Effect.scoped,
    Effect.provide(
      sealedProtocol(`throw new Error(${JSON.stringify(message)});`),
    ),
    Effect.as("it answered"),
    Effect.catchDefect((defect) => Effect.succeed(String(defect))),
    Effect.runPromise,
  );
