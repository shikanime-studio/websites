import type { AnyMessage, Stream } from "@agentclientprotocol/sdk/unstable";
import type { OwnKey } from "../own-key";
import type { Options } from "./acp/session";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, Stream as Streams } from "effect";
import { ThinkingRpcs } from "./worker-rpcs";

/** One that listens for as long as there is a conversation, and one that tells. */
const atOnce = 2;

/** Writes one message after the other, and ends when the other side is gone. */
const writeTo = (writable: WritableStream<AnyMessage>) => {
  const writer = writable.getWriter();
  return {
    write: (message: AnyMessage) => Effect.promise(() => writer.write(message)),
    abort: Effect.promise(() => writer.abort().catch(() => undefined)),
  };
};

/**
 * The harness in a web worker of its own, which ends with the scope. When the
 * worker is lost, `stream` breaks, and with it whatever is being asked.
 */
export const thinkInWorker = Effect.fnUntraced(function* (
  spawn: WorkerService.Options["spawn"],
  model: OwnKey,
  options: Options,
  stream: Stream,
) {
  const ask = yield* WorkerService.connect(ThinkingRpcs, { spawn, atOnce });
  const toApp = writeTo(stream.writable);
  const listening = ask((worker) =>
    Streams.runForEach(worker.listen({ model, ...options }), toApp.write),
  );
  const telling = Streams.fromReadableStream({
    evaluate: () => stream.readable,
    onError: (cause) => cause,
  }).pipe(
    Streams.runForEach((message) => ask((worker) => worker.tell({ message }))),
  );
  yield* Effect.raceFirst(listening, telling).pipe(
    Effect.ignore({ log: "Warn" }),
    Effect.ensuring(toApp.abort),
    Effect.forkScoped,
  );
});
