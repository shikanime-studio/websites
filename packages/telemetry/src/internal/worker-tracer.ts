import type { Exit } from "effect";
import type { Plain } from "./scrub";
import { Cause, Tracer } from "effect";
import { kindOf } from "./failure";
import { plainOf } from "./scrub";

/** What this uses of `tracing` from `cloudflare:workers`. */
export interface WorkerTracing {
  readonly startSpan: (name: string) => {
    readonly setAttribute: (
      key: string,
      value: string | number | boolean,
    ) => unknown;
    readonly end: () => void;
  };
}

/** What a span may say. An address or a header can have anything in it. */
const Told =
  /^(?:rpc\.|http\.(?:request\.method|response\.status_code|route)$)/;

const failureOf = (exit: Exit.Exit<unknown, unknown>): string | null => {
  if (exit._tag === "Success") return null;
  return Cause.hasInterruptsOnly(exit.cause)
    ? "Interrupted"
    : kindOf(Cause.squash(exit.cause));
};

const isSimple = (value: Plain): value is string | number | boolean =>
  value !== null && typeof value !== "object";

/**
 * Shows the spans of Effect among those that Cloudflare makes by itself, so a
 * trace says which call it was, and not only that something was asked of `/rpc`.
 */
export const workerTracer = (tracing: WorkerTracing): Tracer.Tracer =>
  Tracer.make({
    span(options) {
      const span = Tracer.nativeTracer.span(options);
      if (!options.sampled) return span;
      const shown = tracing.startSpan(options.name);
      const end = span.end.bind(span);
      span.end = (endTime, exit) => {
        end(endTime, exit);
        for (const [key, value] of span.attributes) {
          const plain = plainOf(value);
          if (Told.test(key) && isSimple(plain)) shown.setAttribute(key, plain);
        }
        const failure = failureOf(exit);
        if (failure !== null) shown.setAttribute("error.type", failure);
        shown.end();
      };
      return span;
    },
  });
