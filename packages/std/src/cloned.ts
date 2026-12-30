import { Schema, SchemaGetter } from "effect";

/**
 * A value that crosses to the worker as it is, since the browser can clone it:
 * a file goes over by reference, without its bytes.
 */
export const cloned = <A>(is: (value: unknown) => value is A) =>
  Schema.declare(is, {
    toCodecJson: () =>
      Schema.link<A>()(Schema.Any, {
        decode: SchemaGetter.passthrough(),
        encode: SchemaGetter.passthrough(),
      }),
  });

/** Whether a value has these, such as one that only a browser can make. */
export const isObjectWith =
  <A>(...keys: string[]) =>
  (value: unknown): value is A =>
    typeof value === "object" &&
    value !== null &&
    keys.every((key) => key in value);
