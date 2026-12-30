import type { WorkerTracing } from "./internal/worker-tracer";
import { Cause, ErrorReporter, Layer, Logger, Tracer } from "effect";
import { recordOf } from "./internal/log-record";
import { workerTracer } from "./internal/worker-tracer";

export interface WorkerOptions {
  /** The name of the app, as in its address. */
  readonly service: string;
  /** From `cloudflare:workers`. */
  readonly tracing: WorkerTracing;
}

/** One object for each line, whose fields Cloudflare can then be asked for. */
const logger = (service: string) =>
  Logger.withLeveledConsole(
    Logger.make<unknown, unknown>((options) => recordOf(service, options)),
  );

/**
 * Logs what a call died of. An error with a type is an answer, such as a name
 * that is taken: its span says so, and the log stays for what is wrong.
 */
const reporter: ErrorReporter.ErrorReporter = {
  [ErrorReporter.TypeId]: ErrorReporter.TypeId,
  report: ({ cause, fiber, timestamp }) => {
    if (!Cause.hasDies(cause)) return;
    for (const { log } of fiber.getRef(Logger.CurrentLoggers)) {
      log({
        cause,
        fiber,
        date: new Date(Number(timestamp / 1_000_000n)),
        logLevel: "Error",
        message: ["Something failed in a way nobody planned for"],
      });
    }
  },
};

/**
 * What a Worker says about itself, without anything that says who asked. Goes
 * to its log and its traces in Cloudflare, which has both in the shape of
 * OpenTelemetry.
 */
export const layerWorker = ({
  service,
  tracing,
}: WorkerOptions): Layer.Layer<never> =>
  Layer.mergeAll(
    Logger.layer([logger(service)]),
    ErrorReporter.layer([reporter]),
    Layer.succeed(Tracer.Tracer, workerTracer(tracing)),
  );
