import type { ExceptionRecord } from "../internal/exception";
import type { WorkerSpan, WorkerTracing } from "../internal/worker-tracer";
import { AsyncLocalStorage } from "node:async_hooks";

/** A span, with what was said of it. */
export interface SpanInMemory extends WorkerSpan {
  readonly name: string;
  readonly traceId: string;
  readonly spanId: string;
  readonly parentId: string | null;
  readonly attributes: Record<string, string | number | boolean>;
  readonly exceptions: ExceptionRecord[];
  status: "unset" | "error";
  ended: number;
}

interface NewSpan {
  readonly name: string;
  readonly traceId: string;
  readonly spanId: string;
  readonly parentId: string | null;
}

function spanInMemory(made: NewSpan): SpanInMemory {
  const span: SpanInMemory = {
    ...made,
    attributes: {},
    exceptions: [],
    status: "unset",
    ended: 0,
    spanContext: () => made,
    setAttribute: (key, value) => {
      span.attributes[key] = value;
    },
    recordException: (exception) => {
      span.exceptions.push(exception);
    },
    setStatus: ({ code }) => {
      span.status = code;
    },
    end: () => {
      span.ended += 1;
    },
  };
  return span;
}

/**
 * The spans of one request, as Cloudflare makes them: the active one follows
 * what is waited for. Not observed, it gives them ids of only zeros.
 */
export function tracingInMemory({ isObserved = true } = {}) {
  const spans: SpanInMemory[] = [];
  const active = new AsyncLocalStorage<SpanInMemory>();
  const idOf = (length: number, count: number) =>
    (isObserved ? count.toString(16) : "").padStart(length, "0");
  const traceId = idOf(32, 1);
  const request = spanInMemory({
    name: "request",
    traceId,
    spanId: idOf(16, 1),
    parentId: null,
  });
  const getActiveSpan = () => active.getStore() ?? request;
  const tracing = {
    getActiveSpan,
    startActiveSpan: (name, callback) => {
      const span = spanInMemory({
        name,
        traceId,
        spanId: idOf(16, spans.length + 2),
        parentId: getActiveSpan().spanId,
      });
      spans.push(span);
      return active.run(span, () => callback(span));
    },
  } satisfies WorkerTracing;
  return { tracing, spans, request };
}
