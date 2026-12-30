import type { Logger } from "effect";
import type { Plain } from "./scrub";
import { References } from "effect";
import { causesOf, firstPlacesOf } from "./causes";
import { failuresOf } from "./failure";
import { kindOf } from "./kind";
import { plainOf, scrub } from "./scrub";

/**
 * One line of the log. Its fields have the names that OpenTelemetry gives them,
 * but for `level` and `message`, which are how Cloudflare finds these two.
 */
export type LogRecord = Readonly<Record<string, Plain>>;

const textOf = (part: unknown): string => {
  const plain = plainOf(part);
  return typeof plain === "string" ? plain : JSON.stringify(plain);
};

/** Its kind, and what it says, which for many of ours is nothing. */
function sayingOf(error: unknown): string {
  const said = error instanceof Error ? error.message : textOf(error);
  return said === "" ? kindOf(error) : `${kindOf(error)}: ${said}`;
}

function exceptionOf(errors: readonly unknown[]): LogRecord {
  if (errors.length === 0) return {};
  const all = errors.flatMap(causesOf);
  return {
    "exception.type": kindOf(all[0]),
    "exception.message": all
      .map((error) => scrub(sayingOf(error)))
      .join("; caused by "),
    "exception.stacktrace": firstPlacesOf(all),
  };
}

const partsOf = (message: unknown): readonly unknown[] =>
  Array.isArray(message) ? message : [message];

export function recordOf(
  service: string,
  { cause, fiber, logLevel, message }: Logger.Options<unknown>,
): LogRecord {
  const parts = partsOf(message);
  const errors = [
    ...parts.filter((part) => part instanceof Error),
    ...failuresOf(cause),
  ];
  const text = parts.filter((part) => !(part instanceof Error)).map(textOf);
  const annotations = Object.entries(
    fiber.getRef(References.CurrentLogAnnotations),
  ).map(([key, value]): [string, Plain] => [key, plainOf(value)]);
  const { span } = fiber.cache;
  return {
    // First, so that no annotation takes the place of what is below.
    ...Object.fromEntries(annotations),
    level: logLevel.toLowerCase(),
    message: text.join(" ") || (errors.length > 0 ? kindOf(errors[0]) : ""),
    "service.name": service,
    ...exceptionOf(errors),
    ...(span && { trace_id: span.traceId, span_id: span.spanId }),
  };
}
