import type { HttpClientResponse } from "effect/http";
import { nextDay, OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import { Effect, Layer, Option, Schema } from "effect";
import { FetchHttpClient, HttpClient, HttpClientError } from "effect/http";
import { TooFast } from "./too-fast";

/** The number on Cloudflare's own page, past the free requests of a day. */
const pastRequests = /\b1027\b/;

const Refusal = Schema.Union([OutOfCapacity, TooFast]);
const refusalIn = Schema.decodeUnknownOption(Schema.fromJsonString(Refusal));

/** What stands in front of an app says with a status, and not as a call. */
const refusalOf = (body: string): typeof Refusal.Type | null =>
  pastRequests.test(body)
    ? new OutOfCapacity({ until: nextDay(Date.now()) })
    : Option.getOrNull(refusalIn(body));

/**
 * Fails with why nothing was answered. To a call that is the same as no answer,
 * but a page can say what it was.
 */
const orRefusal = Effect.fnUntraced(function* (
  answer: HttpClientResponse.HttpClientResponse,
) {
  if (answer.status < 400) return answer;
  const cause = refusalOf(yield* answer.text);
  if (cause === null) return answer;
  const { request } = answer;
  return yield* new HttpClientError.HttpClientError({
    reason: new HttpClientError.StatusCodeError({
      request,
      response: answer,
      cause,
    }),
  });
});

/** How a call goes out, which hears why it was not answered. */
export const hearingClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.map(
    HttpClient.HttpClient,
    HttpClient.transformResponse(Effect.flatMap(orRefusal)),
  ),
).pipe(Layer.provide(FetchHttpClient.layer));
