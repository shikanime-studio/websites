import type { Duration } from "effect";
import type { Answer } from "./messages";
import type { Request } from "./page";
import { Effect, Schema } from "effect";

/** Asking the tab of an app, whatever carries it there. */

/** No tab of the app is connected, or it closed before it answered. */
export class PageAway extends Schema.TaggedError<PageAway>()("PageAway", {}) {}

/** The app is there, and says why it cannot do this. */
export class PageFailed extends Schema.TaggedError<PageFailed>()("PageFailed", {
  message: Schema.String,
}) {}

/** What a tab that did it says. */
export type Success = Extract<Answer, { _tag: "answer" }>;

/** Asks the tab of an app that is there now. */
export type AskApp = (
  request: Request,
) => Effect.Effect<Success, PageAway | PageFailed>;

/** What a tab answers, unless it says why not, or takes too long. */
export const askPage = Effect.fnUntraced(function* (
  answer: Effect.Effect<Answer, PageAway>,
  { title, wait }: { readonly title: string; readonly wait: Duration.Input },
) {
  const message = `${title} took too long to answer.`;
  const said = yield* Effect.timeoutOrElse(answer, {
    duration: wait,
    orElse: () => Effect.fail(new PageFailed({ message })),
  });
  if (said._tag === "failure") {
    return yield* new PageFailed({ message: said.message });
  }
  return said;
});
