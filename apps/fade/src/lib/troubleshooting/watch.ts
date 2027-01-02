import type { Exit } from "effect";
import type { Telling } from "./doings";
import type { Ending } from "./record";
import { Cause, Effect, Layer, Logger, Tracer } from "effect";
import { runtime } from "effect/reactivity/Atom";
import { doings } from "./doings";
import { nameOf, troubleOf } from "./trouble";

type Hearing = Pick<Telling, "note">;

/**
 * Tells what Fade does, from what Effect says anyway: every request to a worker
 * is a span, and every failure is logged. So nothing that Fade does has to know
 * that it is watched.
 */

export function endingOf(exit: Exit.Exit<unknown, unknown>): Ending {
  if (exit._tag === "Success") return { _tag: "done" };
  if (Cause.hasInterruptsOnly(exit.cause)) return { _tag: "stopped" };
  return { _tag: "failed", name: nameOf(Cause.squash(exit.cause)) };
}

const toMillis = (nanos: bigint): number => Number(nanos) / 1e6;

/** `RpcClient.render` is a `render` to who reads it. */
const requestOf = (span: string): string =>
  span.slice(span.lastIndexOf(".") + 1);

/** Notes when a span ends, whichever tracer made it. */
function followed(span: Tracer.Span, to: Hearing): Tracer.Span {
  const end = span.end.bind(span);
  const id = span.spanId;
  span.end = (endTime, exit) => {
    end(endTime, exit);
    to.note({
      ...{ _tag: "ended", id, at: toMillis(endTime) },
      ending: endingOf(exit),
    });
  };
  return span;
}

/** The tracer that there is, and a note of each request to someone else. */
export const watchedTracer = (
  tracer: Tracer.Tracer,
  to: Hearing,
): Tracer.Tracer =>
  Tracer.make({
    ...(tracer.context && { context: tracer.context.bind(tracer) }),
    span: (options) => {
      const span = tracer.span(options);
      if (options.kind !== "client") return span;
      to.note({
        ...{ _tag: "started", id: span.spanId, name: requestOf(options.name) },
        since: toMillis(options.startTime),
      });
      return followed(span, to);
    },
  });

export const watchedLogger = (to: Hearing) =>
  Logger.make<unknown, void>(({ logLevel, message, date }) => {
    if (logLevel !== "Error" && logLevel !== "Fatal") return;
    to.note({
      ...{ _tag: "trouble", trouble: troubleOf(message, date.getTime()) },
    });
  });

/** For all that runs with it. The console says the same as before. */
export const watchLayer = Layer.mergeAll(
  Logger.layer([watchedLogger(doings)], { mergeWithExisting: true }),
  Layer.effect(
    Tracer.Tracer,
    Effect.map(Effect.tracer, (tracer) => watchedTracer(tracer, doings)),
  ),
);

/** For what runs outside of the services of an atom. */
export const watched = Effect.provide(watchLayer);

/** From now on, for every service that atoms start. */
export const watchServices = (): void => runtime.addGlobalLayer(watchLayer);
