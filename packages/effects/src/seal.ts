import { BrowserWorker } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { RpcClient } from "effect/rpc";

/**
 * Runs a script that nobody here has read, with nothing in its reach.
 *
 * The frame has an origin of its own, so it sees neither the page nor what is
 * stored for it. Its rules allow no address at all and let no text become code,
 * and a worker made in it keeps them. The worker has no page of its own either,
 * and an endless loop in it holds up nobody.
 */
const Rules = [
  "default-src 'none'",
  "script-src 'unsafe-inline' blob:",
  "worker-src blob:",
].join("; ");

/**
 * Only the page can hand the script over, and only the frame can start it. From
 * then on the frame passes on what page and worker say to each other, which is
 * Effect RPC, and reads none of it. For a worker that stops with an error it
 * says so in the same words: that it is there (`0`), and a defect (`1`).
 */
const Frame = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="${Rules}">
<script>
addEventListener("message", ({ data, ports: [port] }) => {
  const worker = new Worker(URL.createObjectURL(new Blob([data])));
  worker.onmessage = ({ data }) => port.postMessage(data);
  worker.onerror = ({ message }) => {
    port.postMessage([0]);
    port.postMessage([1, { _tag: "Defect", defect: String(message) }]);
  };
  port.onmessage = ({ data }) => worker.postMessage(data);
}, { once: true });
</script>`;

/**
 * The page's end of a channel to a worker in the seal, for as long as needed.
 * Whoever uses it has to check all that comes out of it.
 */
export const sealedPort = Effect.fnUntraced(function* (script: string) {
  const frame = yield* Effect.acquireRelease(
    Effect.sync(() => {
      const element = document.createElement("iframe");
      element.setAttribute("sandbox", "allow-scripts");
      element.hidden = true;
      element.srcdoc = Frame;
      return element;
    }),
    // The worker ends with the frame that it is in.
    (element) => Effect.sync(() => element.remove()),
  );
  const { port1, port2 } = yield* Effect.acquireRelease(
    Effect.sync(() => new MessageChannel()),
    ({ port1 }) => Effect.sync(() => port1.close()),
  );
  frame.addEventListener(
    "load",
    () => frame.contentWindow?.postMessage(script, "*", [port2]),
    { once: true },
  );
  document.body.appendChild(frame);
  return port1;
});

/**
 * For the client of a script that answers Effect RPC, in the seal. The script
 * can send anything: only the schemas of its contract stand in between.
 */
export const sealedProtocol = (script: string) =>
  Layer.unwrap(
    Effect.map(sealedPort(script), (port) =>
      RpcClient.layerProtocolWorker({ size: 1 }).pipe(
        Layer.provide(BrowserWorker.layer(() => port)),
      ),
    ),
  );
