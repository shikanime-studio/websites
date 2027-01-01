import type { ModelFailed } from "../model";
import type { Access } from "../own-key";
import { Effect, Redacted, Schema } from "effect";
import { failedAs, failureOf } from "./answer-status";

/** Asks a provider something. What it answers is checked, and never repeated. */

/** With a body, it is sent there. */
export const asked = Effect.fnUntraced(function* (
  { key }: Access,
  address: string,
  body?: Readonly<Record<string, unknown>>,
): Effect.fn.Return<Response, ModelFailed> {
  const headers = {
    authorization: `Bearer ${Redacted.value(key)}`,
    ...(body && { "content-type": "application/json" }),
  };
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(address, {
        ...{ headers, signal, referrerPolicy: "no-referrer" },
        ...(body && { method: "POST", body: JSON.stringify(body) }),
      }),
    catch: () => failedAs("away"),
  });
  if (!response.ok)
    return yield* Effect.flatMap(failureOf(response), Effect.fail);
  return response;
});

/** What `schema` finds in an answer. */
export const readAnswer = <A>(
  response: Response,
  schema: Schema.Decoder<A>,
): Effect.Effect<A, ModelFailed> =>
  Effect.tryPromise(() => response.json()).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(schema)),
    Effect.mapError(() => failedAs("unreadable")),
  );
