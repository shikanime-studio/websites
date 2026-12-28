import type { Layer, Scope } from "effect";
import { Effect } from "effect";
import {
  HttpServer,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";

type Given =
  | HttpServerRequest.HttpServerRequest
  | Scope.Scope
  | Layer.Success<typeof HttpServer.layerServices>;

/**
 * Answers one request of another app of the studio, in someone's name. The
 * cookies of a browser count for nothing here: only what Accounts signed does.
 */
export async function answerApi(
  request: Request,
  api: Effect.Effect<HttpServerResponse.HttpServerResponse, unknown, Given>,
): Promise<Response> {
  const answer = await api.pipe(
    Effect.provideService(
      HttpServerRequest.HttpServerRequest,
      HttpServerRequest.fromWeb(request),
    ),
    // A request that makes no sense is answered so, instead of breaking.
    Effect.catchCause((cause) =>
      Effect.map(
        HttpServerError.causeResponse(cause),
        ([response]) => response,
      ),
    ),
    Effect.map((response) => HttpServerResponse.toWeb(response)),
    Effect.scoped,
    Effect.provide(HttpServer.layerServices),
    Effect.runPromise,
  );
  answer.headers.set("cache-control", "private, no-store");
  return answer;
}
