import type { Layer } from "effect";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import { Effect } from "effect";

/** What a route throws to answer with, and not because something is wrong. */
const isAnswer = (thrown: unknown): boolean =>
  thrown instanceof Response || isRedirect(thrown) || isNotFound(thrown);

/**
 * Answers a request, and logs what no route was ready for. TanStack Start would
 * print the whole error, with what the database was asked for in it.
 */
export async function loggedAnswer<A>(
  { signal }: Request,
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
    return new Response(null, { status: 500 });
  }
}
