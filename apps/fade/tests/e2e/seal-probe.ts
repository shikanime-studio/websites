import { Effect, Option } from "effect";
import { runSealed } from "../../../../packages/effects/src/seal";

/** For the worker in the seal: tries each way out, and says which are open. */
const Probe = `onmessage = async ({ data: address }) => {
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
  postMessage(open);
};`;

/** What a script in the seal gets to, or nothing if it did not answer. */
export const openInSeal = (address: string): Promise<unknown> =>
  runSealed(Probe, address).pipe(
    Effect.map(Option.getOrUndefined),
    Effect.runPromise,
  );
