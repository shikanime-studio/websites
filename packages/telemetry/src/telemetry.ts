import type { LogLevel } from "effect";
import type { WorkerTracing } from "./internal/worker-tracer";
import { Cause, ErrorReporter, Layer, Logger, Tracer } from "effect";
import { exceptionIn, recordOf } from "./internal/log-record";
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

const isWrong = (level: LogLevel.LogLevel): boolean =>
  level === "Error" || level === "Fatal";

/**
 * Marks the request as failed in its trace. What has a span of its own says
 * there how it ended, so this is for the pages, which have none.
 */
const marker = (tracing: WorkerTracing) =>
  Logger.make<unknown, void>((options) => {
    if (!isWrong(options.logLevel) || options.fiber.cache.span) return;
    const exception = exceptionIn(options);
    const shown = exception && tracing.getActiveSpan();
    if (!shown) return;
    shown.recordException(exception);
    shown.setStatus({ code: "error" });
  });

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
 * What goes to the traces of Cloudflare. A runtime from before October 2026, as
 * a dev server can have, knows no active span: it gets the log without traces,
 * as a log line must never fail the request that it is about.
 */
const layerTraces = (tracing: WorkerTracing): Layer.Layer<never> =>
  "getActiveSpan" in tracing
    ? Layer.merge(
        Logger.layer([marker(tracing)], { mergeWithExisting: true }),
        Layer.succeed(Tracer.Tracer, workerTracer(tracing)),
      )
    : Layer.empty;

/**
 * What a Worker says about itself, without anything that says who asked. Goes
 * to its log and its traces in Cloudflare, which has both in the shape of
 * OpenTelemetry.
 */
export const layerWorker = ({
  service,
  tracing,
}: WorkerOptions): Layer.Layer<never> =>
  layerTraces(tracing).pipe(
    Layer.provideMerge(Logger.layer([logger(service)])),
    Layer.merge(ErrorReporter.layer([reporter])),
  );
