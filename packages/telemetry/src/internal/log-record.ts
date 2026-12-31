import type { Logger } from "effect";
import type { ExceptionRecord } from "./exception";
import type { Plain } from "./scrub";
import { References } from "effect";
import { recordOfException, textOf } from "./exception";
import { failuresOf } from "./failure";
import { plainOf } from "./scrub";

/**
 * One line of the log. Its fields have the names that OpenTelemetry gives them,
 * but for `level` and `message`, which are how Cloudflare finds these two.
 */
export type LogRecord = Readonly<Record<string, Plain>>;

const exceptionOf = ({ name, message, stack }: ExceptionRecord): LogRecord => ({
  "exception.type": name,
  "exception.message": message,
  "exception.stacktrace": stack,
});

/** What went wrong is in the line itself, so that no two kinds look the same. */
function messageOf(text: string, exception: ExceptionRecord | null): string {
  if (!exception) return text;
  return text === "" ? exception.name : `${text} (${exception.name})`;
}

const partsOf = (message: unknown): readonly unknown[] =>
  Array.isArray(message) ? message : [message];

/** The errors that a line is about: those it was given, and why it died. */
const errorsOf = ({ cause, message }: Logger.Options<unknown>) => [
  ...partsOf(message).filter((part) => part instanceof Error),
  ...failuresOf(cause),
];

/** What a line has of an error, or `null` for one about something else. */
export function exceptionIn(
  options: Logger.Options<unknown>,
): ExceptionRecord | null {
  const errors = errorsOf(options);
  return errors.length > 0 ? recordOfException(errors) : null;
}

const wordsOf = (message: unknown): string =>
  partsOf(message)
    .filter((part) => !(part instanceof Error))
    .map(textOf)
    .join(" ");

export function recordOf(
  service: string,
  options: Logger.Options<unknown>,
): LogRecord {
  const { fiber, logLevel, message } = options;
  const exception = exceptionIn(options);
  const annotations = Object.entries(
    fiber.getRef(References.CurrentLogAnnotations),
  ).map(([key, value]): [string, Plain] => [key, plainOf(value)]);
  const { span } = fiber.cache;
  return {
    // First, so that no annotation takes the place of what is below.
    ...Object.fromEntries(annotations),
    level: logLevel.toLowerCase(),
    message: messageOf(wordsOf(message), exception),
    "service.name": service,
    ...(exception && exceptionOf(exception)),
    ...(span && { trace_id: span.traceId, span_id: span.spanId }),
  };
}
