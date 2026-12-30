import { Effect, Option } from "effect";
import { ErrorInBrowser, readBrowserFailure } from "./internal/browser-failure";
import { browserOf } from "./internal/user-agent";

/** Far more than ten places in the code need. */
const MostBytes = 4096;

/** Browsers say where a request is from, and no page can change that. */
const isOwnPage = ({ headers, url }: Request): boolean =>
  headers.get("sec-fetch-site") === "same-origin" ||
  headers.get("origin") === new URL(url).origin;

const answer = (status: number) => new Response(null, { status });

/**
 * Logs an error that a page of this app told of with `reportFailure`. Anyone
 * can send anything here, so only what has the shape of a place in code is
 * written down.
 */
export const takeFailure = Effect.fn("takeFailure")(function* (
  request: Request,
) {
  if (!isOwnPage(request)) return answer(403);
  if (Number(request.headers.get("content-length") ?? 0) > MostBytes) {
    return answer(413);
  }
  // A page that is left can take the rest of its request with it.
  const text = yield* Effect.option(Effect.tryPromise(() => request.text()));
  const failure = Option.flatMap(text, (told) =>
    told.length > MostBytes ? Option.none() : readBrowserFailure(told),
  );
  if (Option.isNone(failure)) return answer(400);
  yield* Effect.logError(
    "Something failed in a browser",
    new ErrorInBrowser(failure.value),
  ).pipe(
    Effect.annotateLogs(browserOf(request.headers.get("user-agent") ?? "")),
  );
  return answer(204);
});
