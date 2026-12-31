import type { Exit } from "effect";
import type { AnySpan } from "effect/Tracer";
import type { ExceptionRecord } from "./exception";
import type { Plain } from "./scrub";
import { AsyncLocalStorage } from "node:async_hooks";
import { Cause, Option, Tracer } from "effect";
import { recordOfException } from "./exception";
import { failuresOf } from "./failure";
import { kindOf } from "./kind";
import { plainOf } from "./scrub";

/** What this uses of a span of Cloudflare. */
export interface WorkerSpan {
  readonly spanContext: () => {
    readonly traceId: string;
    readonly spanId: string;
  };
  readonly setAttribute: (
    key: string,
    value: string | number | boolean,
  ) => unknown;
  readonly recordException: (exception: ExceptionRecord) => void;
  readonly setStatus: (status: { readonly code: "error" }) => unknown;
  readonly end: () => void;
}

/** What this uses of `tracing` from `cloudflare:workers`. */
export interface WorkerTracing {
  readonly startActiveSpan: <A>(
    name: string,
    callback: (span: WorkerSpan) => A,
  ) => A;
  readonly getActiveSpan: () =>
    | Pick<WorkerSpan, "recordException" | "setStatus">
    | undefined;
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

/** Runs something where the span is the active one. */
type Within = ReturnType<typeof AsyncLocalStorage.snapshot>;

/** What Cloudflare gives a span without observability. */
const NoId = /^0*$/;
const isGiven = (id: string): boolean => !NoId.test(id);

/** An id that a caller sent can be any text, unless it has this shape. */
const CallerId = /^[\da-f]{16,32}$/;

/**
 * A span of Effect that Cloudflare shows. It has the ids of Cloudflare, so what
 * a log line or a call to another app says of its trace can be looked up there.
 */
class ShownSpan extends Tracer.NativeSpan {
  readonly #shown: WorkerSpan;
  readonly within: Within;

  constructor(
    options: ConstructorParameters<typeof Tracer.NativeSpan>[0],
    shown: WorkerSpan,
    within: Within,
  ) {
    super(options);
    this.#shown = shown;
    this.within = within;
    this.#nameCaller();
  }

  override get traceId(): string {
    const { traceId } = this.#shown.spanContext();
    return isGiven(traceId) ? traceId : super.traceId;
  }

  override get spanId(): string {
    const { spanId } = this.#shown.spanContext();
    return isGiven(spanId) ? spanId : super.spanId;
  }

  override end(endTime: bigint, exit: Exit.Exit<unknown, unknown>): void {
    if (this.status._tag === "Ended") return;
    super.end(endTime, exit);
    this.#tellAttributes();
    this.#tellFailure(exit);
    this.#shown.end();
  }

  /** Cloudflare starts a new trace in each app. This says where it goes on. */
  #nameCaller(): void {
    const caller = Option.getOrUndefined(this.parent);
    if (caller?._tag !== "ExternalSpan") return;
    if (!CallerId.test(caller.traceId) || !CallerId.test(caller.spanId)) return;
    this.#shown.setAttribute("caller.trace_id", caller.traceId);
    this.#shown.setAttribute("caller.span_id", caller.spanId);
  }

  #tellAttributes(): void {
    for (const [key, value] of this.attributes) {
      const plain = plainOf(value);
      if (Told.test(key) && isSimple(plain)) {
        this.#shown.setAttribute(key, plain);
      }
    }
  }

  /** An error with a type is an answer. Only what nobody planned for is wrong. */
  #tellFailure(exit: Exit.Exit<unknown, unknown>): void {
    const failure = failureOf(exit);
    if (failure === null) return;
    this.#shown.setAttribute("error.type", failure);
    if (exit._tag === "Success" || !Cause.hasDies(exit.cause)) return;
    this.#shown.recordException(recordOfException(failuresOf(exit.cause)));
    this.#shown.setStatus({ code: "error" });
  }
}

const withinOf = (span: AnySpan | undefined): Within | undefined =>
  span instanceof ShownSpan ? span.within : undefined;

/**
 * Shows the spans of Effect among those that Cloudflare makes by itself, so a
 * trace says which call it was, and not only that something was asked of `/rpc`.
 *
 * All that an effect does runs where its span is the active one. What it asks of
 * a database or another app is then below it in the trace, and not beside it.
 */
export const workerTracer = (tracing: WorkerTracing): Tracer.Tracer =>
  Tracer.make({
    span(options) {
      if (!options.sampled) return Tracer.nativeTracer.span(options);
      const start = () =>
        tracing.startActiveSpan(
          options.name,
          (shown) =>
            new ShownSpan(options, shown, AsyncLocalStorage.snapshot()),
        );
      const within = withinOf(Option.getOrUndefined(options.parent));
      return within ? within(start) : start();
    },
    context(primitive, fiber) {
      const run = () => primitive["~effect/Effect/evaluate"](fiber);
      const within = withinOf(fiber.cache.span);
      return within ? within(run) : run();
    },
  });
