import { Deferred, Effect, Option, Schema } from "effect";

/** What the frame says for a worker that stopped with an error. */
const Defect = Schema.Tuple([
  Schema.Literal(1),
  Schema.Struct({ _tag: Schema.Literal("Defect"), defect: Schema.String }),
]);
const defectIn = Schema.decodeUnknownOption(Defect);

/** Whether the worker asks something: all else is from the frame. */
const isAsked = (data: unknown): boolean =>
  Array.isArray(data) && data.length > 1 && data[0] === 0;

/**
 * The seal is made for a worker that answers. Here the worker asks, so what the
 * frame says of one that stopped is taken out on the way.
 */
export const appPort = Effect.fnUntraced(function* (sealed: MessagePort) {
  const broken = yield* Deferred.make<string>();
  const { port1, port2 } = yield* Effect.acquireRelease(
    Effect.sync(() => new MessageChannel()),
    ({ port1 }) => Effect.sync(() => port1.close()),
  );
  sealed.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (isAsked(data)) return port1.postMessage(data);
    Option.map(defectIn(data), ([, { defect }]) =>
      Deferred.doneUnsafe(broken, Effect.succeed(defect)),
    );
  };
  port1.onmessage = ({ data }: MessageEvent<unknown>) =>
    sealed.postMessage(data);
  return { port: port2, broken: Deferred.await(broken) };
});
