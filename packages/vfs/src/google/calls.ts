import type { Denied } from "../errors";
import type { Again } from "../usual";
import { Effect, Schedule } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { Denied as DeniedError, Full, NotFound, Unavailable } from "../errors";
import { usualAgain } from "../usual";
import { GoogleFileSchema, GoogleProblem, TooFast } from "./contract";

/** How Google Drive is asked, and what its answers mean. */

export type Request = HttpClientRequest.HttpClientRequest;
export type Response = HttpClientResponse.HttpClientResponse;

export const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });

/** For what does no harm when it is done twice. */
export const patiently = <A, E extends { readonly _tag: string }>(
  request: Effect.Effect<A, E>,
  { pause, times }: Again = usualAgain,
) =>
  Effect.retry(request, {
    schedule: Schedule.exponential(pause),
    times,
    while: ({ _tag }) => _tag === "Unavailable",
  });

/** What an answer that is not a success means, for what was asked about `id`. */
export const refusal = Effect.fnUntraced(function* (
  response: Response,
  id: string,
) {
  const { status } = response;
  if (status === 404) return new NotFound({ id });
  if (status === 401) return new DeniedError();
  if (status !== 403) return unavailable(`Google Drive answered ${status}`);
  const reasons = yield* HttpClientResponse.schemaBodyJson(GoogleProblem)(
    response,
  ).pipe(
    Effect.map(({ error }) => error.errors?.map(({ reason }) => reason) ?? []),
    Effect.orElseSucceed((): readonly string[] => []),
  );
  // Going too fast is also a 403.
  if (reasons.some((reason) => TooFast.test(reason))) {
    return unavailable("Google Drive asks to slow down");
  }
  return reasons.includes("storageQuotaExceeded")
    ? new Full()
    : new DeniedError();
});

export const fileFrom = (answer: Response) =>
  Effect.mapError(
    HttpClientResponse.schemaBodyJson(GoogleFileSchema)(answer),
    unavailable,
  );

/** The ways to ask, with a token that is asked for before each request. */
export const makeCalls = Effect.fnUntraced(function* (
  token: Effect.Effect<string, Denied>,
) {
  const http = yield* HttpClient.HttpClient;

  /** The answer, whatever it is. Google does not allow a trace's headers. */
  const send = (request: Request): Effect.Effect<Response, Unavailable> =>
    http
      .execute(request)
      .pipe(
        Effect.provideService(HttpClient.TracerPropagationEnabled, false),
        Effect.mapError(unavailable),
      );
  /** `id` is what is not there when Google finds nothing. */
  const askToWrite = Effect.fnUntraced(function* (
    request: Request,
    id: string,
  ) {
    const answer = yield* send(
      HttpClientRequest.bearerToken(request, yield* token),
    );
    if (answer.status >= 200 && answer.status < 300) return answer;
    return yield* Effect.flatMap(refusal(answer, id), Effect.fail);
  });
  const ask = (request: Request, id: string) =>
    askToWrite(request, id).pipe(
      // No room is no reason not to read.
      Effect.catchTag("Full", (full) => Effect.fail(unavailable(full))),
    );
  return { send, ask, askToWrite };
});

export type Calls = Effect.Success<ReturnType<typeof makeCalls>>;
