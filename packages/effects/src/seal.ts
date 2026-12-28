import { Duration, Effect } from "effect";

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

const Frame = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="${Rules}">
<script>
addEventListener("message", ({ data, ports: [port] }) => {
  const address = URL.createObjectURL(new Blob([data.script]));
  const worker = new Worker(address);
  worker.onmessage = ({ data }) => port.postMessage(data);
  worker.onerror = () => port.postMessage(null);
  worker.postMessage(data.input);
}, { once: true });
</script>`;

/** The worker takes this long to start on a slow phone, and then some. */
const Patience = Duration.seconds(20);

/**
 * The first thing that the script answers to `input`, or nothing when it takes
 * too long. It can be anything: check it.
 */
export const runSealed = (script: string, input: string) =>
  Effect.gen(function* () {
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
    return yield* Effect.callback<unknown>((resume) => {
      port1.onmessage = ({ data }: MessageEvent<unknown>) =>
        resume(Effect.succeed(data));
      frame.addEventListener(
        "load",
        () => frame.contentWindow?.postMessage({ script, input }, "*", [port2]),
        { once: true },
      );
      document.body.appendChild(frame);
    });
  }).pipe(Effect.scoped, Effect.timeoutOption(Patience));
