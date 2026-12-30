/**
 * What the address of a page can say, read once by its route. An address is
 * also written by hand, cut off by a chat, or kept from an older version, so
 * what does not fit is left out and the page still opens.
 */
import { Effect, Schema, SchemaTransformation } from "effect";

/**
 * A field of an address, or nothing when it does not fit. It is then named with
 * `undefined`, as the router keeps the wrong value of what is only left out.
 */
export const orNothing = <A extends Schema.Top>(field: A) =>
  Schema.optional(
    Schema.UndefinedOr(field).pipe(
      Schema.catchDecoding(() => Effect.succeedSome(undefined)),
    ),
  );

/** An id or a word. The router reads `?open=12` as a number. */
export const text = Schema.Union([
  Schema.String,
  Schema.Finite,
  Schema.Boolean,
]).pipe(
  Schema.decodeTo(
    Schema.NonEmptyString,
    SchemaTransformation.transform<string, string | number | boolean>({
      decode: String,
      encode: (word) => word,
    }),
  ),
);
