import { Effect } from "effect";
import { ModelFailed } from "../model";

/** What the answers of providers mean, when they are not what was asked for. */

type Reason = ModelFailed["reason"];

/** Says nothing of what the provider wrote, which may repeat what it was sent. */
export const failedAs = (reason: Reason): ModelFailed =>
  new ModelFailed({ reason, message: `The provider: ${reason}` });

const reasonOf = (status: number): Reason => {
  if (status === 401 || status === 403) return "refused";
  if (status === 402) return "unpaid";
  if (status === 404) return "missing";
  if (status === 413) return "tooLong";
  if (status === 429) return "busy";
  return status >= 500 ? "away" : "broken";
};

/** How providers say that a conversation has outgrown the model. */
const Outgrown = /context[ _](?:length|window)|too many tokens/i;

/** Most answer 400 to all that they can't take, and only say why in words. */
const isOutgrown = (response: Response): Effect.Effect<boolean> =>
  response.status === 400
    ? Effect.tryPromise(() => response.clone().text()).pipe(
        Effect.map((words) => Outgrown.test(words)),
        Effect.orElseSucceed(() => false),
      )
    : Effect.succeed(false);

/** Why `response` is not what was asked for. Who asked can still read it. */
export const failureOf = (response: Response): Effect.Effect<ModelFailed> =>
  Effect.map(isOutgrown(response), (outgrown) =>
    failedAs(outgrown ? "tooLong" : reasonOf(response.status)),
  );
