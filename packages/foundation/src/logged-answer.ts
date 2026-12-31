import type { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import type { Layer } from "effect";
import { languageInCookie } from "@shikanime-studio/design/i18n/cookie";
import {
  acceptedTags,
  defaultLanguage,
  firstLanguage,
} from "@shikanime-studio/design/i18n/languages";
import {
  capacityAnswer,
  capacityIn,
} from "@shikanime-studio/std/out-of-capacity";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { Effect } from "effect";
import { capacityWords } from "./capacity-words";

/** What a route throws to answer with, and not because something is wrong. */
const isAnswer = (thrown: unknown): boolean =>
  thrown instanceof Response || isRedirect(thrown) || isNotFound(thrown);

/** Out of capacity, in words for a person, and as data for a program. */
function outOfCapacity(asked: Headers, met: OutOfCapacity): Response {
  const answer = capacityAnswer(met, Date.now());
  if (!asked.get("accept")?.includes("text/html")) return answer;
  const language =
    languageInCookie(asked.get("cookie") ?? "") ??
    firstLanguage(acceptedTags(asked.get("accept-language") ?? "")) ??
    defaultLanguage;
  const headers = new Headers(answer.headers);
  headers.set("content-type", "text/plain; charset=utf-8");
  headers.set("content-language", language);
  // The server does not know what time it is for them.
  const words = capacityWords(met, language, "UTC");
  return new Response(met.until === null ? words : `${words} (UTC)`, {
    status: answer.status,
    headers,
  });
}

/**
 * Answers a request, and logs what no route was ready for. TanStack Start would
 * print the whole error, with what the database was asked for in it.
 */
export async function loggedAnswer<A>(
  { signal, headers }: Request,
  telemetry: Layer.Layer<never>,
  answer: () => A | Promise<A>,
): Promise<A | Response> {
  try {
    return await answer();
  } catch (thrown) {
    // Whoever asked has left, or this is the answer.
    if (signal.aborted || isAnswer(thrown)) throw thrown;
    await Effect.runPromise(
      Effect.logError("A request was not answered", thrown).pipe(
        Effect.provide(telemetry),
      ),
    );
    const met = capacityIn(thrown, Date.now());
    return met === null
      ? new Response(null, { status: 500 })
      : outOfCapacity(headers, met);
  }
}
